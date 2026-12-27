import { NextRequest } from 'next/server';
import { z } from 'zod';
import { connectDB } from '@/lib/mongodb';
import { MessMenu } from '@/models/MessMenu';
import { requireAuthUser } from '@/lib/auth';
import { generateMealPlanWithGroq } from '@/lib/groq';
import { withAiCache } from '@/lib/ai-cache';
import { handleApiError, jsonOk } from '@/lib/api-response';

const PlannerRequestSchema = z.object({
  days: z.number().int().min(1).max(7).default(1),
  dietRequest: z.string().trim().max(800).default('Balanced Indian & high-protein diet'),
  targets: z
    .object({
      calories: z.number().int().min(800).max(10000),
      protein: z.number().nonnegative().max(1000),
      carbs: z.number().nonnegative().max(1500),
      fat: z.number().nonnegative().max(500),
    })
    .optional(),
  selectedMeals: z
    .array(z.enum(['breakfast', 'lunch', 'snack', 'dinner']))
    .min(1)
    .optional(),
  force: z.boolean().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuthUser(req);
    const body = await req.json();
    const parsed = PlannerRequestSchema.parse(body);

    await connectDB();
    const activeMessMenu =
      user.livingSetup === 'hostel_mess'
        ? await MessMenu.findOne({ userId: user._id, isActive: true }).lean()
        : null;

    const resolvedCalories = parsed.targets?.calories ?? user.dailyCalorieGoal ?? 2000;
    const resolvedMacros = parsed.targets
      ? {
          protein: parsed.targets.protein,
          carbs: parsed.targets.carbs,
          fat: parsed.targets.fat,
        }
      : user.macroGoals ?? { protein: 120, carbs: 225, fat: 65 };
    const resolvedDietRequest =
      parsed.dietRequest || 'Balanced Indian & high-protein diet';

    const { value: plan, cached, cachedAt } = await withAiCache({
      namespace: 'meal_plan',
      ttlDays: 7,
      force: parsed.force,
      keyInput: {
        days: parsed.days,
        dietRequest: resolvedDietRequest.toLowerCase(),
        dailyCalorieGoal: resolvedCalories,
        macroGoals: resolvedMacros,
        dietaryPreferences: [...(user.dietaryPreferences ?? [])].sort(),
        selectedMeals: [...(parsed.selectedMeals ?? [])].sort(),
        livingSetup: user.livingSetup ?? 'home_kitchen',
        messMenuTemplate: activeMessMenu?.templateName ?? null,
      },
      compute: () =>
        generateMealPlanWithGroq({
          days: parsed.days,
          dietRequest: resolvedDietRequest,
          dailyCalorieGoal: resolvedCalories,
          macroGoals: resolvedMacros,
          dietaryPreferences: user.dietaryPreferences ?? [],
          selectedMeals: parsed.selectedMeals,
          livingSetup: user.livingSetup ?? 'home_kitchen',
          messMenuDays: activeMessMenu?.days,
        }),
    });

    return jsonOk({
      plan,
      usedMessTemplate: activeMessMenu?.templateName ?? null,
      cached,
      cachedAt,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
