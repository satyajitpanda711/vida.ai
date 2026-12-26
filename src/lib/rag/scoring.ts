import type { EvidenceTier } from '../../models/NutritionKnowledge.ts';

export const EVIDENCE_TIER_WEIGHTS: Record<EvidenceTier, number> = {
  tier_1_guideline: 1.0,
  tier_2_peer_reviewed: 0.85,
  tier_3_reference: 0.7,
  unverified: 0.5,
};

export interface RetrievedChunk {
  documentId: string;
  title: string;
  source: string;
  sourceName: string;
  sourceUrl?: string;
  evidenceTier: EvidenceTier;
  publicationDate?: string;
  lastVerifiedAt?: string;
  category: string;
  content: string;
  vectorScore: number;
  relevanceScore: number;
  hybridScore: number;
}

export interface RetrievalSource {
  documentId: string;
  title: string;
  source: string;
  sourceName: string;
  sourceUrl?: string;
  evidenceTier: EvidenceTier;
  publicationDate?: string;
  lastVerifiedAt?: string;
  category: string;
  score: number;
  excerpt: string;
}

export function keywordOverlapScore(query: string, text: string): number {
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
 * Pure relevance + evidence-tier scoring helper.
 * Relevance (0.75 vector + 0.25 keyword) always leads; evidence tier only provides
 * a bounded 15% multiplier when relevance meets the minimum floor (>= 0.22).
 */
export function computeEvidenceAwareScore(input: {
  vectorScore: number;
  keywordScore: number;
  evidenceTier?: EvidenceTier;
}): { relevanceScore: number; hybridScore: number } {
  const relevanceScore = Math.max(
    0,
    Math.min(1, input.vectorScore * 0.75 + input.keywordScore * 0.25)
  );
  const tier = input.evidenceTier ?? 'tier_3_reference';
  const weight = EVIDENCE_TIER_WEIGHTS[tier] ?? 0.7;

  const multiplier = relevanceScore >= 0.22 ? 0.85 + 0.15 * weight : 0.85;
  const hybridScore = Math.round(relevanceScore * multiplier * 1000) / 1000;

  return {
    relevanceScore: Math.round(relevanceScore * 1000) / 1000,
    hybridScore,
  };
}

/**
 * Deduplicates sources by documentId (keeping highest-scoring chunk per document)
 * and packs context within maxContextChars.
 */
export function deduplicateAndPackChunks(
  chunks: RetrievedChunk[],
  options?: { topK?: number; maxContextChars?: number; minRelevance?: number }
): { contextText: string; sources: RetrievalSource[] } {
  const topK = options?.topK ?? 4;
  const maxChars = options?.maxContextChars ?? 1600;
  const minRelevance = options?.minRelevance ?? 0.15;

  const filtered = chunks.filter((c) => c.relevanceScore >= minRelevance);
  const sorted = [...filtered].sort((a, b) => b.hybridScore - a.hybridScore);

  const seenDocs = new Set<string>();
  const contextParts: string[] = [];
  const sources: RetrievalSource[] = [];
  let usedChars = 0;

  for (const chunk of sorted) {
    if (seenDocs.has(chunk.documentId)) continue;
    if (sources.length >= topK) break;

    const tierLabel = chunk.evidenceTier.replace(/_/g, ' ');
    const formatted = `[Source: ${chunk.title} | ${chunk.sourceName} | ${tierLabel}${chunk.publicationDate ? ` (${chunk.publicationDate})` : ''}]\n${chunk.content}`;
    if (usedChars + formatted.length > maxChars && contextParts.length > 0) {
      break;
    }

    seenDocs.add(chunk.documentId);
    contextParts.push(formatted);
    usedChars += formatted.length;
    sources.push({
      documentId: chunk.documentId,
      title: chunk.title,
      source: chunk.source,
      sourceName: chunk.sourceName,
      ...(chunk.sourceUrl ? { sourceUrl: chunk.sourceUrl } : {}),
      evidenceTier: chunk.evidenceTier,
      ...(chunk.publicationDate ? { publicationDate: chunk.publicationDate } : {}),
      ...(chunk.lastVerifiedAt ? { lastVerifiedAt: chunk.lastVerifiedAt } : {}),
      category: chunk.category,
      score: chunk.hybridScore,
      excerpt: chunk.content.slice(0, 140) + (chunk.content.length > 140 ? '...' : ''),
    });
  }

  return {
    contextText: contextParts.join('\n\n'),
    sources,
  };
}
