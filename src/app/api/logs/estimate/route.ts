import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAuthUser } from '@/lib/auth';
import { estimateMealWithGroq } from '@/lib/groq';
import { withAiCache } from '@/lib/ai-cache';
import { handleApiError, jsonOk } from '@/lib/api-response';

const EstimateRequestSchema = z.object({
  description: z.string().trim().min(2).max(400),
  mealType: z.enum(['breakfast', 'lunch', 'dinner', 'snack']).optional(),
  force: z.boolean().optional(),
});

export async function POST(req: NextRequest) {
  try {
    await requireAuthUser(req);
    const body = await req.json();
    const parsed = EstimateRequestSchema.parse(body);

    const { value: estimate, cached, cachedAt } = await withAiCache({
      namespace: 'meal_estimate',
      ttlDays: 30,
      force: parsed.force,
      keyInput: {
        description: parsed.description.toLowerCase(),
        mealType: parsed.mealType ?? 'any',
      },
      compute: () =>
        estimateMealWithGroq({
          description: parsed.description,
          mealType: parsed.mealType,
        }),
    });

    return jsonOk({ estimate, cached, cachedAt });
  } catch (error) {
    return handleApiError(error);
  }
}
