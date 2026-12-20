import type { PipelineStage } from 'mongoose';
import { connectDB } from '@/lib/mongodb';
import { NutritionKnowledge } from '@/models/NutritionKnowledge';
import { cosineSimilarity, embedQuery } from '@/lib/rag/embeddings';
import { ensureNutritionKnowledgeSeeded } from '@/lib/rag/ingest';

export interface RetrievedChunk {
  documentId: string;
  title: string;
  source: string;
  category: string;
  content: string;
  vectorScore: number;
  hybridScore: number;
}

export interface RetrievalResult {
  mode: 'atlas_vector_search' | 'local_hybrid_fallback';
  contextText: string;
  sources: Array<{
    documentId: string;
    title: string;
    source: string;
    category: string;
    score: number;
    excerpt: string;
  }>;
}

function keywordOverlapScore(query: string, text: string): number {
  const tokens = query
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 3);
  if (tokens.length === 0) return 0;
  const lower = text.toLowerCase();
  let hits = 0;
  for (const tok of tokens) {
    if (lower.includes(tok)) hits += 1;
  }
  return hits / tokens.length;
}

/**
 * Hybrid retrieval pipeline:
 * 1. Ensures nutrition_knowledge is seeded.
 * 2. Embeds query with E5 (`query: ...`).
 * 3. Tries MongoDB Atlas `$vectorSearch` with optional metadata filters;
 *    automatically falls back to in-process cosine similarity on local MongoDB.
 * 4. Reranks with hybrid score (0.75 vector + 0.25 keyword overlap).
 * 5. Packs chunks within a strict token/character budget with source attribution.
 */
export async function retrieveNutritionKnowledge(options: {
  query: string;
  category?: string;
  language?: string;
  topK?: number;
  maxContextChars?: number;
}): Promise<RetrievalResult> {
  await connectDB();
  await ensureNutritionKnowledgeSeeded();

  const topK = options.topK ?? 4;
  const maxChars = options.maxContextChars ?? 1600;
  const queryVector = await embedQuery(options.query);

  const filter: Record<string, string> = {};
  if (options.category) filter['metadata.category'] = options.category;
  if (options.language) filter['metadata.language'] = options.language;

  let mode: RetrievalResult['mode'] = 'atlas_vector_search';
  let candidates: Array<{
    content: string;
    metadata: {
      documentId: string;
      title: string;
      source: string;
      category: string;
    };
    vectorScore: number;
  }> = [];

  // Attempt native MongoDB Atlas $vectorSearch first
  try {
    const pipeline: Array<Record<string, unknown>> = [
      {
        $vectorSearch: {
          index: 'nutrition_vector_index',
          path: 'embedding',
          queryVector,
          numCandidates: 40,
          limit: 12,
          ...(Object.keys(filter).length > 0 ? { filter } : {}),
        },
      },
      {
        $project: {
          content: 1,
          metadata: 1,
          vectorScore: { $meta: 'vectorSearchScore' },
        },
      },
    ];

    const atlasHits = await NutritionKnowledge.aggregate(
      pipeline as unknown as PipelineStage[]
    );
    candidates = atlasHits.map((h) => ({
      content: h.content as string,
      metadata: h.metadata,
      vectorScore: typeof h.vectorScore === 'number' ? h.vectorScore : 0,
    }));
  } catch {
    // Graceful fallback for local MongoDB or before Atlas Vector Index is created
    mode = 'local_hybrid_fallback';
    const docs = await NutritionKnowledge.find(filter).lean();
    candidates = docs.map((d) => ({
      content: d.content,
      metadata: {
        documentId: d.metadata.documentId,
        title: d.metadata.title,
        source: d.metadata.source,
        category: d.metadata.category,
      },
      vectorScore: cosineSimilarity(queryVector, d.embedding),
    }));
  }

  // Hybrid rerank: 0.75 vector similarity + 0.25 lexical keyword overlap
  const reranked: RetrievedChunk[] = candidates
    .map((c) => {
      const kw = keywordOverlapScore(options.query, `${c.metadata.title} ${c.content}`);
      const hybridScore = Math.round((c.vectorScore * 0.75 + kw * 0.25) * 1000) / 1000;
      return {
        documentId: c.metadata.documentId,
        title: c.metadata.title,
        source: c.metadata.source,
        category: c.metadata.category,
        content: c.content,
        vectorScore: Math.round(c.vectorScore * 1000) / 1000,
        hybridScore,
      };
    })
    .sort((a, b) => b.hybridScore - a.hybridScore)
    .slice(0, topK);

  // Token-budgeted context assembly
  let usedChars = 0;
  const contextParts: string[] = [];
  const sources: RetrievalResult['sources'] = [];

  for (const chunk of reranked) {
    const formatted = `[Source: ${chunk.title} (${chunk.source})]\n${chunk.content}`;
    if (usedChars + formatted.length > maxChars && contextParts.length > 0) {
      break;
    }
    contextParts.push(formatted);
    usedChars += formatted.length;
    sources.push({
      documentId: chunk.documentId,
      title: chunk.title,
      source: chunk.source,
      category: chunk.category,
      score: chunk.hybridScore,
      excerpt: chunk.content.slice(0, 140) + (chunk.content.length > 140 ? '...' : ''),
    });
  }

  return {
    mode,
    contextText: contextParts.join('\n\n'),
    sources,
  };
}
