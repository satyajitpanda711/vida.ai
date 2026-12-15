import { NextRequest } from 'next/server';
import { isValidObjectId } from 'mongoose';
import { z } from 'zod';
import { connectDB } from '@/lib/mongodb';
import { SavedFood } from '@/models/SavedFood';
import { FoodLog } from '@/models/FoodLog';
import { requireAuthUser } from '@/lib/auth';
import type { NutrientProfile } from '@/lib/schemas';
import { handleApiError, jsonError, jsonOk } from '@/lib/api-response';

const LogStapleSchema = z.object({
  mealType: z.enum(['breakfast', 'lunch', 'dinner', 'snack']).optional(),
  servings: z.number().positive().max(20).default(1),
  loggedAt: z.string().datetime().optional(),
});

function scaleProfile(profile: NutrientProfile, servings: number): NutrientProfile {
  const s = (v: number | null) =>
    v !== null ? Math.round(v * servings * 100) / 100 : null;
  return {
    calories: s(profile.calories),
    protein: s(profile.protein),
    carbs: s(profile.carbs),
    sugar: s(profile.sugar),
    fat: s(profile.fat),
    saturatedFat: s(profile.saturatedFat),
    fiber: s(profile.fiber),
    sodiumMg: s(profile.sodiumMg),
  };
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuthUser(req);
    const { id } = await context.params;

    if (!isValidObjectId(id)) {
      return jsonError('Invalid staple ID', 400);
    }

    const body = await req.json().catch(() => ({}));
    const parsed = LogStapleSchema.parse(body);

    await connectDB();
    const staple = await SavedFood.findOne({ _id: id, userId: user._id });
    if (!staple) {
      return jsonError('Saved staple not found', 404);
    }

    const nutrientSnapshot = scaleProfile(staple.nutrients, parsed.servings);

    const log = await FoodLog.create({
      userId: user._id,
      barcode: null,
      productName: `${staple.name} (${staple.portionLabel})`,
      brand: staple.brand || 'My Staple',
      mealType: parsed.mealType ?? staple.defaultMealType,
      servings: parsed.servings,
      basis: 'perServing',
      gramsConsumed: null,
      nutrientSnapshot,
      sourceReferenceSnapshot: {
        servingSize: staple.portionLabel,
        per100g: null,
        perServing: staple.nutrients,
      },
      loggedAt: parsed.loggedAt ? new Date(parsed.loggedAt) : new Date(),
    });

    staple.usageCount += 1;
    staple.lastUsedAt = new Date();
    await staple.save();

    return jsonOk({ log, staple }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
