import crypto from 'node:crypto';
import { connectDB } from '@/lib/mongodb';
import { AICache, type IAICache } from '@/models/AICache';

function buildCacheKey(namespace: IAICache['namespace'], keyInput: unknown): string {
  const hash = crypto
    .createHash('sha256')
    .update(JSON.stringify(keyInput))
    .digest('hex');
  return `${namespace}:${hash}`;
}

/**
 * MongoDB-backed cache wrapper for deterministic AI responses.
 * Returns cached results on repeat inputs and only calls Groq on cache miss (or force=true).
 */
export async function withAiCache<T>(options: {
  namespace: IAICache['namespace'];
  keyInput: unknown;
  ttlDays?: number;
  force?: boolean;
  compute: () => Promise<T>;
}): Promise<{ value: T; cached: boolean; cachedAt: string }> {
  const cacheKey = buildCacheKey(options.namespace, options.keyInput);
  const ttlMs = (options.ttlDays ?? 30) * 24 * 60 * 60 * 1000;

  if (!options.force) {
    try {
      await connectDB();
      const hit = await AICache.findOne({
        cacheKey,
        expiresAt: { $gt: new Date() },
      }).lean();
      if (hit?.payload !== undefined) {
        const ts = hit.updatedAt ?? hit.createdAt ?? new Date();
        return {
          value: hit.payload as T,
          cached: true,
          cachedAt: new Date(ts).toISOString(),
        };
      }
    } catch {
      // Cache read failure must never block AI execution
    }
  }

  const value = await options.compute();
  const now = new Date();
  let cachedAt = now.toISOString();

  try {
    await connectDB();
    const saved = await AICache.findOneAndUpdate(
      { cacheKey },
      {
        $set: {
          cacheKey,
          namespace: options.namespace,
          payload: value,
          expiresAt: new Date(Date.now() + ttlMs),
        },
      },
      { upsert: true, new: true }
    ).lean();
    if (saved?.updatedAt) {
      cachedAt = new Date(saved.updatedAt).toISOString();
    }
  } catch {
    // Cache write failure must never block response
  }

  return { value, cached: false, cachedAt };
}
