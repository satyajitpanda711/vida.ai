import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAuthUser } from '@/lib/auth';
import { retrieveNutritionKnowledge } from '@/lib/rag/retrieve';
import { handleApiError, jsonOk } from '@/lib/api-response';

const RagQuerySchema = z.object({
  query: z.string().trim().min(2).max(400),
  category: z.string().trim().optional(),
  language: z.string().trim().optional(),
  topK: z.number().int().min(1).max(10).optional(),
});

export async function POST(req: NextRequest) {
  try {
    await requireAuthUser(req);
    const body = await req.json();
    const parsed = RagQuerySchema.parse(body);

    const result = await retrieveNutritionKnowledge({
      query: parsed.query,
      category: parsed.category,
      language: parsed.language,
      topK: parsed.topK ?? 4,
    });

    return jsonOk(result);
  } catch (error) {
    return handleApiError(error);
  }
}
