import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAuthUser } from '@/lib/auth';
import { regenerateSingleMealWithGroq } from '@/lib/groq';
import { handleApiError, jsonOk } from '@/lib/api-response';

const RegenerateMealSchema = z.object({
  mealType: z.enum(['breakfast', 'lunch', 'snack', 'dinner']),
  currentMealName: z.string().trim().min(1).max(200),
  targetCalories: z.number().nonnegative().default(500),
  targetProtein: z.number().nonnegative().default(30),
  reason: z.string().trim().max(200).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuthUser(req);
    const body = await req.json();
    const parsed = RegenerateMealSchema.parse(body);

    const meal = await regenerateSingleMealWithGroq({
      mealType: parsed.mealType,
      currentMealName: parsed.currentMealName,
      targetCalories: parsed.targetCalories,
      targetProtein: parsed.targetProtein,
      dietaryPreferences: user.dietaryPreferences ?? [],
      livingSetup: user.livingSetup ?? 'home_kitchen',
      reason: parsed.reason,
    });

    return jsonOk({ meal });
  } catch (error) {
    return handleApiError(error);
  }
}
