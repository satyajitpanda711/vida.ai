import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAuthUser } from '@/lib/auth';
import { parseNutritionLabelWithGroq } from '@/lib/groq';
import { handleApiError, jsonOk } from '@/lib/api-response';

const ParseLabelRequestSchema = z.object({
  rawText: z.string().trim().min(8).max(4000),
  productNameHint: z.string().trim().max(160).optional(),
});

export async function POST(req: NextRequest) {
  try {
    await requireAuthUser(req);
    const body = await req.json();
    const parsed = ParseLabelRequestSchema.parse(body);

    const result = await parseNutritionLabelWithGroq({
      rawText: parsed.rawText,
      productNameHint: parsed.productNameHint,
    });

    return jsonOk({ parsed: result });
  } catch (error) {
    return handleApiError(error);
  }
}
