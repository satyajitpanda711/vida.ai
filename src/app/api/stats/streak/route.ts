import { NextRequest } from 'next/server';
import { connectDB } from '@/lib/mongodb';
import { FoodLog } from '@/models/FoodLog';
import { requireAuthUser } from '@/lib/auth';
import { handleApiError, jsonOk } from '@/lib/api-response';

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuthUser(req);
    await connectDB();

    // Look back 90 days for consecutive logging streak
    const now = new Date();
    const start = new Date();
    start.setUTCDate(now.getUTCDate() - 90);
    start.setUTCHours(0, 0, 0, 0);

    const logs = await FoodLog.find({
      userId: user._id,
      loggedAt: { $gte: start, $lte: now },
    })
      .select('loggedAt nutrientSnapshot')
      .lean();

    const daySet = new Set<string>();
    const todayStr = now.toISOString().slice(0, 10);
    let todayCalories = 0;
    let todayProtein = 0;

    for (const l of logs) {
      const dayKey = new Date(l.loggedAt).toISOString().slice(0, 10);
      daySet.add(dayKey);
      if (dayKey === todayStr) {
        todayCalories += l.nutrientSnapshot?.calories ?? 0;
        todayProtein += l.nutrientSnapshot?.protein ?? 0;
      }
    }

    // Count consecutive days ending today (or yesterday if nothing logged today yet)
    let streak = 0;
    const cursor = new Date(`${todayStr}T12:00:00.000Z`);
    if (!daySet.has(todayStr)) {
      cursor.setUTCDate(cursor.getUTCDate() - 1);
    }
    while (daySet.has(cursor.toISOString().slice(0, 10))) {
      streak += 1;
      cursor.setUTCDate(cursor.getUTCDate() - 1);
    }

    const proteinRemaining = Math.max(
      Math.round((user.macroGoals?.protein ?? 120) - todayProtein),
      0
    );
    const caloriesRemaining = Math.round(
      (user.dailyCalorieGoal ?? 2000) - todayCalories
    );

    let proteinNudge: string | null = null;
    if (proteinRemaining >= 20 && caloriesRemaining >= 120) {
      proteinNudge = `${proteinRemaining}g protein remaining today within your ${caloriesRemaining} kcal budget — try 150g paneer, 2 boiled eggs, or 1 scoop whey.`;
    } else if (proteinRemaining > 0 && proteinRemaining < 20 && caloriesRemaining >= 80) {
      proteinNudge = `Almost there! Just ${proteinRemaining}g protein left to hit your daily target.`;
    }

    return jsonOk({
      streakDays: streak,
      loggedToday: daySet.has(todayStr),
      proteinNudge,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
