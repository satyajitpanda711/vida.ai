import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAuthUser } from '@/lib/auth';
import { estimateMealWithGroq } from '@/lib/groq';
import { handleApiError, jsonOk } from '@/lib/api-response';

const EstimateRequestSchema = z.object({
  description: z.string().trim().min(2).max(400),
  mealType: z.enum(['breakfast', 'lunch', 'dinner', 'snack']).optional(),
});

export async function POST(req: NextRequest) {
  try {
    await requireAuthUser(req);
    const body = await req.json();
    const parsed = EstimateRequestSchema.parse(body);

    const estimate = await estimateMealWithGroq({
      description: parsed.description,
      mealType: parsed.mealType,
    });

    return jsonOk({ estimate });
  } catch (error) {
    return handleApiError(error);
  }
}
