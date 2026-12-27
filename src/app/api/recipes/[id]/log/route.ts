import { NextRequest } from 'next/server';
import { isValidObjectId } from 'mongoose';
import { requireAuthUser } from '@/lib/auth';
import { connectDB } from '@/lib/mongodb';
import { handleApiError, jsonError, jsonOk } from '@/lib/api-response';
import { RecipeLogRequestSchema } from '@/lib/schemas/recipe';
import type { NutrientProfile } from '@/lib/schemas';
import { FoodLog } from '@/models/FoodLog';
import { Recipe } from '@/models/Recipe';

type RouteContext = { params: Promise<{ id: string }> };

function round1(n: number | null): number | null {
  if (n === null || !Number.isFinite(n)) return null;
  return Math.round(n * 10) / 10;
}

function scaleProfile(
  profile: NutrientProfile,
  servings: number
): NutrientProfile {
  return {
    calories: round1(profile.calories !== null ? profile.calories * servings : null),
    protein: round1(profile.protein !== null ? profile.protein * servings : null),
    carbs: round1(profile.carbs !== null ? profile.carbs * servings : null),
    sugar: round1(profile.sugar !== null ? profile.sugar * servings : null),
    fat: round1(profile.fat !== null ? profile.fat * servings : null),
    saturatedFat: round1(
      profile.saturatedFat !== null ? profile.saturatedFat * servings : null
    ),
    fiber: round1(profile.fiber !== null ? profile.fiber * servings : null),
    sodiumMg: round1(profile.sodiumMg !== null ? profile.sodiumMg * servings : null),
  };
}

export async function POST(req: NextRequest, context: RouteContext) {
  try {
    const user = await requireAuthUser(req);
    const { id } = await context.params;
    if (!isValidObjectId(id)) {
      return jsonError('Invalid recipe ID', 400);
    }

    const rawBody = await req.json().catch(() => ({}));
    const parsed = RecipeLogRequestSchema.parse(rawBody);

    await connectDB();

    if (parsed.idempotencyKey) {
      const existing = await FoodLog.findOne({
        userId: user._id,
        idempotencyKey: parsed.idempotencyKey,
      }).lean();
      if (existing) {
        return jsonOk({ log: existing, deduplicated: true });
      }
    }

    const recipe = await Recipe.findOne({ _id: id, userId: user._id }).lean();
    if (!recipe) {
      return jsonError('Recipe not found', 404);
    }

    const perServing = recipe.nutrition.perServing;
    const nutrientSnapshot = scaleProfile(perServing, parsed.servingsConsumed);

    const hasEstimated =
      (recipe.nutrition.provenanceBreakdown?.estimatedCount ?? 0) > 0;
    const dataSource = hasEstimated ? 'ai_estimated' : 'database_derived';

    const log = await FoodLog.create({
      userId: user._id,
      barcode: null,
      productName: recipe.title,
      brand: recipe.cuisine || 'Imported Recipe',
      mealType: parsed.mealType,
      servings: parsed.servingsConsumed,
      basis: 'perServing',
      gramsConsumed: null,
      dataSource,
      confidence: hasEstimated ? 'medium' : 'high',
      ...(parsed.idempotencyKey ? { idempotencyKey: parsed.idempotencyKey } : {}),
      nutrientSnapshot,
      sourceReferenceSnapshot: {
        servingSize: `1 serving (1/${recipe.servings} of recipe)`,
        per100g: null,
        perServing,
      },
      loggedAt: new Date(),
    });

    return jsonOk({ log, deduplicated: false }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
