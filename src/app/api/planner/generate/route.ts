import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAuthUser } from '@/lib/auth';
import { generateMealPlanWithGroq } from '@/lib/groq';
import { handleApiError, jsonOk } from '@/lib/api-response';

const PlannerRequestSchema = z.object({
  days: z.number().int().min(1).max(7).default(1),
  dietRequest: z.string().trim().max(800).default('Balanced Indian & high-protein diet'),
});

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuthUser(req);
    const body = await req.json();
    const parsed = PlannerRequestSchema.parse(body);

    const plan = await generateMealPlanWithGroq({
      days: parsed.days,
      dietRequest: parsed.dietRequest || 'Balanced Indian & high-protein diet',
      dailyCalorieGoal: user.dailyCalorieGoal ?? 2000,
      macroGoals: user.macroGoals ?? { protein: 120, carbs: 225, fat: 65 },
      dietaryPreferences: user.dietaryPreferences ?? [],
    });

    return jsonOk({ plan });
  } catch (error) {
    return handleApiError(error);
  }
}
