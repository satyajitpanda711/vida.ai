import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAuthUser } from '@/lib/auth';
import { explainIngredientWithGroq } from '@/lib/groq';
import { handleApiError, jsonOk } from '@/lib/api-response';

const ExplainIngredientRequestSchema = z.object({
  ingredient: z.string().trim().min(1).max(160),
  productName: z.string().trim().max(200).optional(),
  ingredientsText: z.string().trim().max(2000).optional(),
});

export async function POST(req: NextRequest) {
  try {
    await requireAuthUser(req);
    const body = await req.json();
    const parsed = ExplainIngredientRequestSchema.parse(body);

    const insight = await explainIngredientWithGroq({
      ingredient: parsed.ingredient,
      productName: parsed.productName,
      ingredientsText: parsed.ingredientsText,
    });

    return jsonOk({ insight });
  } catch (error) {
    return handleApiError(error);
  }
}
