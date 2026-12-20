import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAuthUser } from '@/lib/auth';
import {
  ensureNutritionKnowledgeSeeded,
  ingestNutritionDocument,
} from '@/lib/rag/ingest';
import { handleApiError, jsonOk } from '@/lib/api-response';

const IngestRequestSchema = z.object({
  seedDefaults: z.boolean().optional(),
  document: z
    .object({
      documentId: z.string().trim().min(2).max(120),
      title: z.string().trim().min(2).max(200),
      source: z.string().trim().min(2).max(200),
      category: z.string().trim().min(2).max(80),
      language: z.string().trim().min(2).max(16).optional(),
      version: z.number().int().min(1).optional(),
      content: z.string().trim().min(20).max(25000),
    })
    .optional(),
});

export async function POST(req: NextRequest) {
  try {
    await requireAuthUser(req);
    const body = await req.json().catch(() => ({}));
    const parsed = IngestRequestSchema.parse(body);

    if (parsed.document) {
      const result = await ingestNutritionDocument(parsed.document);
      return jsonOk(result, 201);
    }

    const totalChunks = await ensureNutritionKnowledgeSeeded();
    return jsonOk({ seeded: true, totalChunks });
  } catch (error) {
    return handleApiError(error);
  }
}
