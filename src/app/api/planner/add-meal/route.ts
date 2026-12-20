import { NextRequest } from 'next/server';
import { z } from 'zod';
import { connectDB } from '@/lib/mongodb';
import { SavedMealPlan } from '@/models/MealPlan';
import { requireAuthUser } from '@/lib/auth';
import { handleApiError, jsonOk } from '@/lib/api-response';

const AddMealToPlanSchema = z.object({
  mealType: z.enum(['breakfast', 'lunch', 'snack', 'dinner']),
  meal: z.object({
    name: z.string().trim().min(1).max(160),
    portion: z.string().trim().min(1).max(80),
    calories: z.number().nonnegative(),
    protein: z.number().nonnegative(),
    carbs: z.number().nonnegative(),
    fat: z.number().nonnegative(),
  }),
});

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuthUser(req);
    const body = await req.json();
    const parsed = AddMealToPlanSchema.parse(body);

    await connectDB();
    let activePlan = await SavedMealPlan.findOne({
      userId: user._id,
      isActive: true,
    }).sort({ updatedAt: -1 });

    const emptySlot = {
      name: 'Not planned',
      portion: '—',
      calories: 0,
      protein: 0,
      carbs: 0,
      fat: 0,
    };

    if (!activePlan) {
      activePlan = await SavedMealPlan.create({
        userId: user._id,
        planTitle: 'Custom Daily Plan',
        dailyTargetSummary: `${user.dailyCalorieGoal} kcal · ${user.macroGoals.protein}g Protein`,
        startDate: new Date().toISOString().slice(0, 10),
        targets: {
          calories: user.dailyCalorieGoal,
          protein: user.macroGoals.protein,
          carbs: user.macroGoals.carbs,
          fat: user.macroGoals.fat,
        },
        selectedMeals: ['breakfast', 'lunch', 'snack', 'dinner'],
        days: [
          {
            dayNumber: 1,
            dayLabel: 'Day 1',
            totalCalories: parsed.meal.calories,
            totalProtein: parsed.meal.protein,
            meals: {
              breakfast: parsed.mealType === 'breakfast' ? parsed.meal : emptySlot,
              lunch: parsed.mealType === 'lunch' ? parsed.meal : emptySlot,
              snack: parsed.mealType === 'snack' ? parsed.meal : emptySlot,
              dinner: parsed.mealType === 'dinner' ? parsed.meal : emptySlot,
            },
          },
        ],
        groceryList: [],
        isActive: true,
      });
      return jsonOk({ activePlan }, 201);
    }

    const updatedDays = [...activePlan.days];
    if (updatedDays.length > 0) {
      const day0 = { ...updatedDays[0] };
      day0.meals = {
        ...day0.meals,
        [parsed.mealType]: parsed.meal,
      };
      day0.totalCalories =
        day0.meals.breakfast.calories +
        day0.meals.lunch.calories +
        day0.meals.snack.calories +
        day0.meals.dinner.calories;
      day0.totalProtein =
        day0.meals.breakfast.protein +
        day0.meals.lunch.protein +
        day0.meals.snack.protein +
        day0.meals.dinner.protein;
      updatedDays[0] = day0;
    }

    activePlan.days = updatedDays;
    activePlan.markModified('days');
    await activePlan.save();

    return jsonOk({ activePlan });
  } catch (error) {
    return handleApiError(error);
  }
}
