import { NextRequest } from 'next/server';
import { z } from 'zod';
import { connectDB } from '@/lib/mongodb';
import { FoodLog } from '@/models/FoodLog';
import { SavedFood } from '@/models/SavedFood';
import { ChatMessage } from '@/models/ChatMessage';
import { requireAuthUser } from '@/lib/auth';
import { searchIFCTProducts } from '@/lib/ifct';
import { retrieveNutritionKnowledge } from '@/lib/rag/retrieve';
import { askNutritionCompanionWithGroq } from '@/lib/groq';
import { handleApiError, jsonOk } from '@/lib/api-response';

const ChatRequestSchema = z.object({
  question: z.string().trim().min(2).max(500),
});

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuthUser(req);
    await connectDB();

    const rows = await ChatMessage.find({ userId: user._id })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    const messages = rows.reverse().map((m) => ({
      _id: String(m._id),
      role: m.role,
      text: m.text,
      recommendations: m.recommendations ?? [],
      sources: m.sources ?? [],
      retrievalMode: m.retrievalMode,
      createdAt: m.createdAt,
    }));

    return jsonOk({ messages });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const user = await requireAuthUser(req);
    await connectDB();

    const result = await ChatMessage.deleteMany({ userId: user._id });
    return jsonOk({ deletedCount: result.deletedCount });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuthUser(req);
    const body = await req.json();
    const parsed = ChatRequestSchema.parse(body);

    await connectDB();

    const now = new Date();
    const todayStr = now.toISOString().slice(0, 10);
    const todayStart = new Date(`${todayStr}T00:00:00.000Z`);
    const todayEnd = new Date(`${todayStr}T23:59:59.999Z`);

    const sevenDaysAgo = new Date(todayStart);
    sevenDaysAgo.setUTCDate(sevenDaysAgo.getUTCDate() - 6);

    const [todayLogs, recentLogs, staples] = await Promise.all([
      FoodLog.find({
        userId: user._id,
        loggedAt: { $gte: todayStart, $lte: todayEnd },
      }).lean(),
      FoodLog.find({
        userId: user._id,
        loggedAt: { $gte: sevenDaysAgo, $lte: todayEnd },
      })
        .select('productName mealType')
        .lean(),
      SavedFood.find({ userId: user._id })
        .sort({ usageCount: -1 })
        .limit(8)
        .lean(),
    ]);

    const eaten = todayLogs.reduce(
      (acc, l) => {
        acc.calories += l.nutrientSnapshot?.calories ?? 0;
        acc.protein += l.nutrientSnapshot?.protein ?? 0;
        acc.carbs += l.nutrientSnapshot?.carbs ?? 0;
        acc.fat += l.nutrientSnapshot?.fat ?? 0;
        return acc;
      },
      { calories: 0, protein: 0, carbs: 0, fat: 0 }
    );

    const remainingBudget = {
      calories: Math.round((user.dailyCalorieGoal ?? 2000) - eaten.calories),
      protein: Math.max(Math.round((user.macroGoals?.protein ?? 120) - eaten.protein), 0),
      carbs: Math.max(Math.round((user.macroGoals?.carbs ?? 225) - eaten.carbs), 0),
      fat: Math.max(Math.round((user.macroGoals?.fat ?? 65) - eaten.fat), 0),
    };

    // Build Nutrition Memory from 7-day habits
    const freqMap = new Map<string, number>();
    const mealCounts = { breakfast: 0, lunch: 0, dinner: 0, snack: 0 };
    for (const l of recentLogs) {
      freqMap.set(l.productName, (freqMap.get(l.productName) ?? 0) + 1);
      if (l.mealType in mealCounts) {
        mealCounts[l.mealType as keyof typeof mealCounts] += 1;
      }
    }

    const frequentFoods7d = Array.from(freqMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([name]) => name);

    const skippedMeals = Object.entries(mealCounts)
      .filter(([, count]) => count <= 1)
      .map(([meal]) => meal);

    const skippedMealsHint =
      skippedMeals.length > 0
        ? `User rarely logs: ${skippedMeals.join(', ')}`
        : 'User logs all meal slots regularly';

    // Pull grounded IFCT candidates matching question keywords or high-protein staples
    const keyword =
      parsed.question
        .split(/\s+/)
        .find((w) => w.length >= 4 && !/^(have|what|left|today|with|that|this|food|meal)$/i.test(w)) ??
      'paneer';

    const ifctHits = await searchIFCTProducts(keyword, 6).catch(() => []);
    const fallbackHits =
      ifctHits.length < 3 ? await searchIFCTProducts('dal', 4).catch(() => []) : [];
    const ifctCandidates = [...ifctHits, ...fallbackHits].slice(0, 6).map((i) => ({
      name: i.name,
      caloriesPer100g: i.caloriesPer100g,
    }));

    // Retrieve grounded nutrition guidelines via hybrid MongoDB + E5 RAG
    const rag = await retrieveNutritionKnowledge({
      query: parsed.question,
      topK: 3,
      maxContextChars: 1400,
    }).catch(() => ({
      mode: 'local_hybrid_fallback' as const,
      contextText: '',
      sources: [],
    }));

    const reply = await askNutritionCompanionWithGroq({
      question: parsed.question,
      remainingBudget,
      dietaryPreferences: user.dietaryPreferences ?? [],
      nutritionMemory: {
        topStaples: staples.map((s) => ({
          name: s.name,
          portionLabel: s.portionLabel,
          calories: s.nutrients?.calories ?? null,
          protein: s.nutrients?.protein ?? null,
        })),
        frequentFoods7d,
        skippedMealsHint,
      },
      ifctCandidates,
      knowledgeContext: rag.contextText || undefined,
    });

    await ChatMessage.insertMany([
      {
        userId: user._id,
        role: 'user',
        text: parsed.question,
        recommendations: [],
        sources: [],
      },
      {
        userId: user._id,
        role: 'assistant',
        text: reply.answer,
        recommendations: reply.recommendations,
        sources: rag.sources,
        retrievalMode: rag.mode,
      },
    ]);

    return jsonOk({
      remainingBudget,
      reply,
      sources: rag.sources,
      retrievalMode: rag.mode,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
