import { pipeline } from '@huggingface/transformers';

export const EMBEDDING_MODEL = 'Xenova/multilingual-e5-small';
export const EMBEDDING_DIMENSIONS = 384;

type FeatureExtractor = (
  text: string | string[],
  options?: { pooling?: 'mean' | 'none' | 'cls'; normalize?: boolean }
) => Promise<{ data: Float32Array | number[]; dims?: number[] }>;

declare global {
  var vidaEmbeddingPipelinePromise: Promise<FeatureExtractor> | undefined;
}

async function getExtractor(): Promise<FeatureExtractor> {
  if (!global.vidaEmbeddingPipelinePromise) {
    global.vidaEmbeddingPipelinePromise = pipeline(
      'feature-extraction',
      EMBEDDING_MODEL
    ) as unknown as Promise<FeatureExtractor>;
  }
  return global.vidaEmbeddingPipelinePromise;
}

/**
 * Generates a 384-dim normalized E5 passage embedding for document chunks.
 */
export async function embedPassage(text: string): Promise<number[]> {
  const extractor = await getExtractor();
  const output = await extractor(`passage: ${text.trim()}`, {
    pooling: 'mean',
    normalize: true,
  });
  return Array.from(output.data);
}

/**
 * Generates a 384-dim normalized E5 query embedding for user questions.
 */
export async function embedQuery(text: string): Promise<number[]> {
  const extractor = await getExtractor();
  const output = await extractor(`query: ${text.trim()}`, {
    pooling: 'mean',
    normalize: true,
  });
  return Array.from(output.data);
}

/**
 * Computes cosine similarity (dot product for L2-normalized vectors).
 */
export function cosineSimilarity(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  let dot = 0;
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
  }
  return dot;
}
