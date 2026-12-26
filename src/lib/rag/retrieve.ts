import type { PipelineStage } from 'mongoose';
import { connectDB } from '@/lib/mongodb';
import { NutritionKnowledge, type EvidenceTier } from '@/models/NutritionKnowledge';
import { cosineSimilarity, embedQuery, warmUpEmbeddingModel } from '@/lib/rag/embeddings';
import { ensureNutritionKnowledgeSeeded } from '@/lib/rag/ingest';
import {
  computeEvidenceAwareScore,
  deduplicateAndPackChunks,
  EVIDENCE_TIER_WEIGHTS,
  keywordOverlapScore,
  type RetrievalSource,
  type RetrievedChunk,
} from '@/lib/rag/scoring';

export {
  computeEvidenceAwareScore,
  deduplicateAndPackChunks,
  EVIDENCE_TIER_WEIGHTS,
  keywordOverlapScore,
  type RetrievalSource,
  type RetrievedChunk,
};

export interface RetrievalResult {
  mode: 'atlas_vector_search' | 'local_hybrid_fallback' | 'unavailable';
  contextText: string;
  sources: RetrievalSource[];
}

function getConfiguredRagTimeoutMs(override?: number): number {
  if (override !== undefined) return override;
  const envVal = Number(process.env.RAG_TIMEOUT_MS);
  return Number.isFinite(envVal) && envVal >= 500 ? envVal : 6000;
}

/**
 * Warms up the local embedding model and ensures the nutrition corpus is seeded
 * outside the critical path of user requests.
 */
export async function warmUpRag(): Promise<{ durationMs: number }> {
  const start = Date.now();
  await Promise.all([warmUpEmbeddingModel(), ensureNutritionKnowledgeSeeded()]);
  return { durationMs: Date.now() - start };
}

/**
 * Evidence-aware hybrid retrieval pipeline with graceful timeout & local fallback.
 */
export async function retrieveNutritionKnowledge(options: {
  query: string;
  category?: string;
  language?: string;
  topK?: number;
  maxContextChars?: number;
  minRelevance?: number;
  timeoutMs?: number;
}): Promise<RetrievalResult> {
  const timeoutMs = getConfiguredRagTimeoutMs(options.timeoutMs);

  const runRetrieval = async (): Promise<RetrievalResult> => {
    await connectDB();
    await ensureNutritionKnowledgeSeeded();

    const queryVector = await embedQuery(options.query);

    const filter: Record<string, string> = {};
    if (options.category) filter['metadata.category'] = options.category;
    if (options.language) filter['metadata.language'] = options.language;

    let mode: 'atlas_vector_search' | 'local_hybrid_fallback' = 'atlas_vector_search';
    let candidates: Array<{
      content: string;
      metadata: {
        documentId: string;
        title: string;
        source: string;
        sourceName?: string;
        sourceUrl?: string;
        evidenceTier?: EvidenceTier;
        publicationDate?: string;
        lastVerifiedAt?: Date | string;
        category: string;
      };
      vectorScore: number;
    }> = [];

    try {
      const pipeline: Array<Record<string, unknown>> = [
        {
          $vectorSearch: {
            index: 'nutrition_vector_index',
            path: 'embedding',
            queryVector,
            numCandidates: 40,
            limit: 16,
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
      mode = 'local_hybrid_fallback';
      const docs = await NutritionKnowledge.find(filter).lean();
      candidates = docs.map((d) => ({
        content: d.content,
        metadata: {
          documentId: d.metadata.documentId,
          title: d.metadata.title,
          source: d.metadata.source,
          sourceName: d.metadata.sourceName,
          sourceUrl: d.metadata.sourceUrl,
          evidenceTier: d.metadata.evidenceTier,
          publicationDate: d.metadata.publicationDate,
          lastVerifiedAt: d.metadata.lastVerifiedAt,
          category: d.metadata.category,
        },
        vectorScore: cosineSimilarity(queryVector, d.embedding),
      }));
    }

    const scored: RetrievedChunk[] = candidates.map((c) => {
      const kw = keywordOverlapScore(options.query, `${c.metadata.title} ${c.content}`);
      const evidenceTier: EvidenceTier = c.metadata.evidenceTier ?? 'tier_3_reference';
      const { relevanceScore, hybridScore } = computeEvidenceAwareScore({
        vectorScore: c.vectorScore,
        keywordScore: kw,
        evidenceTier,
      });

      return {
        documentId: c.metadata.documentId,
        title: c.metadata.title,
        source: c.metadata.source,
        sourceName: c.metadata.sourceName ?? c.metadata.source,
        sourceUrl: c.metadata.sourceUrl,
        evidenceTier,
        publicationDate: c.metadata.publicationDate,
        lastVerifiedAt: c.metadata.lastVerifiedAt
          ? new Date(c.metadata.lastVerifiedAt).toISOString()
          : undefined,
        category: c.metadata.category,
        content: c.content,
        vectorScore: Math.round(c.vectorScore * 1000) / 1000,
        relevanceScore,
        hybridScore,
      };
    });

    const packed = deduplicateAndPackChunks(scored, {
      topK: options.topK,
      maxContextChars: options.maxContextChars,
      minRelevance: options.minRelevance,
    });

    return {
      mode,
      contextText: packed.contextText,
      sources: packed.sources,
    };
  };

  try {
    return await Promise.race([
      runRetrieval(),
      new Promise<RetrievalResult>((resolve) =>
        setTimeout(
          () => resolve({ mode: 'unavailable', contextText: '', sources: [] }),
          timeoutMs
        )
      ),
    ]);
  } catch {
    return { mode: 'unavailable', contextText: '', sources: [] };
  }
}
