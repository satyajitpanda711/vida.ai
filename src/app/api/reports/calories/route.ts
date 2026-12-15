import { NextRequest } from 'next/server';
import { connectDB } from '@/lib/mongodb';
import { FoodLog } from '@/models/FoodLog';
import { requireAuthUser } from '@/lib/auth';
import { generateCalorieInsightsWithGroq } from '@/lib/groq';
import { handleApiError, jsonOk } from '@/lib/api-response';

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuthUser(req);
    await connectDB();

    const daysParam = Number(req.nextUrl.searchParams.get('days') ?? '7');
    const days = Number.isFinite(daysParam)
      ? Math.min(Math.max(Math.round(daysParam), 1), 90)
      : 7;
    const includeInsights =
      req.nextUrl.searchParams.get('includeInsights') !== 'false';

    const endDate = new Date();
    const startDate = new Date();
    startDate.setUTCDate(endDate.getUTCDate() - (days - 1));
    startDate.setUTCHours(0, 0, 0, 0);

    const logs = await FoodLog.find({
      userId: user._id,
      loggedAt: { $gte: startDate, $lte: endDate },
    }).sort({ loggedAt: 1 });

    // Group immutable nutrient snapshots by YYYY-MM-DD
    const byDay = new Map<
      string,
      {
        date: string;
        calories: number;
        protein: number;
        carbs: number;
        sugar: number;
        fat: number;
        fiber: number;
        entryCount: number;
      }
    >();

    for (const log of logs) {
      const dayKey = new Date(log.loggedAt).toISOString().slice(0, 10);
      const current = byDay.get(dayKey) ?? {
        date: dayKey,
        calories: 0,
        protein: 0,
        carbs: 0,
        sugar: 0,
        fat: 0,
        fiber: 0,
        entryCount: 0,
      };
      const s = log.nutrientSnapshot;
      current.calories += s.calories ?? 0;
      current.protein += s.protein ?? 0;
      current.carbs += s.carbs ?? 0;
      current.sugar += s.sugar ?? 0;
      current.fat += s.fat ?? 0;
      current.fiber += s.fiber ?? 0;
      current.entryCount += 1;
      byDay.set(dayKey, current);
    }

    const dailyBreakdown = Array.from(byDay.values()).map((d) => ({
      ...d,
      calories: Math.round(d.calories * 10) / 10,
      protein: Math.round(d.protein * 10) / 10,
      carbs: Math.round(d.carbs * 10) / 10,
      sugar: Math.round(d.sugar * 10) / 10,
      fat: Math.round(d.fat * 10) / 10,
      fiber: Math.round(d.fiber * 10) / 10,
    }));

    const activeDays = Math.max(dailyBreakdown.length, 1);
    const totalSum = dailyBreakdown.reduce(
      (acc, d) => {
        acc.calories += d.calories;
        acc.protein += d.protein;
        acc.carbs += d.carbs;
        acc.sugar += d.sugar;
        acc.fat += d.fat;
        acc.fiber += d.fiber;
        return acc;
      },
      { calories: 0, protein: 0, carbs: 0, sugar: 0, fat: 0, fiber: 0 }
    );

    const averageDaily = {
      calories: Math.round((totalSum.calories / activeDays) * 10) / 10,
      protein: Math.round((totalSum.protein / activeDays) * 10) / 10,
      carbs: Math.round((totalSum.carbs / activeDays) * 10) / 10,
      sugar: Math.round((totalSum.sugar / activeDays) * 10) / 10,
      fat: Math.round((totalSum.fat / activeDays) * 10) / 10,
      fiber: Math.round((totalSum.fiber / activeDays) * 10) / 10,
    };

    let aiInsights = null;
    if (includeInsights && logs.length > 0 && process.env.GROQ_API_KEY) {
      aiInsights = await generateCalorieInsightsWithGroq({
        daysAnalyzed: dailyBreakdown.length,
        dailyCalorieGoal: user.dailyCalorieGoal,
        macroGoals: user.macroGoals,
        averageDailyCalories: averageDaily.calories,
        averageDailyMacros: {
          protein: averageDaily.protein,
          carbs: averageDaily.carbs,
          fat: averageDaily.fat,
          sugar: averageDaily.sugar,
          fiber: averageDaily.fiber,
        },
        dietaryPreferences: user.dietaryPreferences,
      });
    }

    return jsonOk({
      reportType: 'calorie_nutrition_report',
      generatedAt: new Date().toISOString(),
      periodDays: days,
      activeLoggedDays: dailyBreakdown.length,
      goals: {
        dailyCalorieGoal: user.dailyCalorieGoal,
        macroGoals: user.macroGoals,
      },
      averageDaily,
      dailyBreakdown,
      aiInsights,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
