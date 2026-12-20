import { NextRequest } from 'next/server';
import { z } from 'zod';
import { connectDB } from '@/lib/mongodb';
import { SavedMealPlan } from '@/models/MealPlan';
import { requireAuthUser } from '@/lib/auth';
import { MealPlanSchema } from '@/lib/schemas';
import { handleApiError, jsonOk } from '@/lib/api-response';

const SavePlanRequestSchema = z.object({
  plan: MealPlanSchema,
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  targets: z.object({
    calories: z.number().nonnegative(),
    protein: z.number().nonnegative(),
    carbs: z.number().nonnegative(),
    fat: z.number().nonnegative(),
  }),
  selectedMeals: z
    .array(z.enum(['breakfast', 'lunch', 'snack', 'dinner']))
    .default(['breakfast', 'lunch', 'snack', 'dinner']),
});

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuthUser(req);
    await connectDB();

    const activePlan = await SavedMealPlan.findOne({
      userId: user._id,
      isActive: true,
    }).sort({ updatedAt: -1 });

    return jsonOk({ activePlan });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuthUser(req);
    const body = await req.json();
    const parsed = SavePlanRequestSchema.parse(body);

    await connectDB();
    await SavedMealPlan.updateMany(
      { userId: user._id },
      { $set: { isActive: false } }
    );

    const saved = await SavedMealPlan.create({
      userId: user._id,
      planTitle: parsed.plan.planTitle,
      dailyTargetSummary: parsed.plan.dailyTargetSummary,
      startDate: parsed.startDate ?? new Date().toISOString().slice(0, 10),
      targets: parsed.targets,
      selectedMeals: parsed.selectedMeals,
      days: parsed.plan.days,
      groceryList: parsed.plan.groceryList,
      isActive: true,
    });

    return jsonOk({ activePlan: saved }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
