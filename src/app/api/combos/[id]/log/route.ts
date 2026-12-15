import { NextRequest } from 'next/server';
import { isValidObjectId } from 'mongoose';
import { z } from 'zod';
import { connectDB } from '@/lib/mongodb';
import { MealCombo } from '@/models/MealCombo';
import { FoodLog } from '@/models/FoodLog';
import { requireAuthUser } from '@/lib/auth';
import { handleApiError, jsonError, jsonOk } from '@/lib/api-response';

const LogComboSchema = z.object({
  mealType: z.enum(['breakfast', 'lunch', 'dinner', 'snack']).optional(),
  loggedAt: z.string().datetime().optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuthUser(req);
    const { id } = await context.params;

    if (!isValidObjectId(id)) {
      return jsonError('Invalid combo ID', 400);
    }

    const body = await req.json().catch(() => ({}));
    const parsed = LogComboSchema.parse(body);

    await connectDB();
    const combo = await MealCombo.findOne({ _id: id, userId: user._id });
    if (!combo) {
      return jsonError('Meal combo not found', 404);
    }

    const targetMeal = parsed.mealType ?? combo.defaultMealType;
    const loggedAt = parsed.loggedAt ? new Date(parsed.loggedAt) : new Date();

    const createdLogs = await FoodLog.insertMany(
      combo.items.map((item) => ({
        userId: user._id,
        barcode: null,
        productName: `${item.name} (${item.portionLabel})`,
        brand: `Combo: ${combo.name}`,
        mealType: targetMeal,
        servings: 1,
        basis: 'perServing',
        gramsConsumed: null,
        nutrientSnapshot: item.nutrients,
        sourceReferenceSnapshot: {
          servingSize: item.portionLabel,
          per100g: null,
          perServing: item.nutrients,
        },
        loggedAt,
      }))
    );

    combo.usageCount += 1;
    combo.lastUsedAt = new Date();
    await combo.save();

    return jsonOk({ count: createdLogs.length, logs: createdLogs }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
