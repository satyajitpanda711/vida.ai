import { NextRequest } from 'next/server';
import { isValidObjectId } from 'mongoose';
import { connectDB } from '@/lib/mongodb';
import { MealCombo } from '@/models/MealCombo';
import { requireAuthUser } from '@/lib/auth';
import { CreateMealComboSchema, type NutrientProfile } from '@/lib/schemas';
import { handleApiError, jsonError, jsonOk } from '@/lib/api-response';

function sumProfiles(profiles: NutrientProfile[]): NutrientProfile {
  const sumKey = (key: keyof NutrientProfile) => {
    let hasValue = false;
    let total = 0;
    for (const p of profiles) {
      const val = p[key];
      if (val !== null && val !== undefined) {
        hasValue = true;
        total += val;
      }
    }
    return hasValue ? Math.round(total * 100) / 100 : null;
  };

  return {
    calories: sumKey('calories'),
    protein: sumKey('protein'),
    carbs: sumKey('carbs'),
    sugar: sumKey('sugar'),
    fat: sumKey('fat'),
    saturatedFat: sumKey('saturatedFat'),
    fiber: sumKey('fiber'),
    sodiumMg: sumKey('sodiumMg'),
  };
}

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuthUser(req);
    await connectDB();

    const combos = await MealCombo.find({ userId: user._id })
      .sort({ usageCount: -1, lastUsedAt: -1 })
      .limit(30);

    return jsonOk({ combos });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuthUser(req);
    const body = await req.json();
    const parsed = CreateMealComboSchema.parse(body);

    await connectDB();
    const totalNutrients = sumProfiles(parsed.items.map((i) => i.nutrients));

    const combo = await MealCombo.create({
      userId: user._id,
      name: parsed.name,
      defaultMealType: parsed.defaultMealType,
      items: parsed.items,
      totalNutrients,
      usageCount: 1,
      lastUsedAt: new Date(),
    });

    return jsonOk({ combo }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const user = await requireAuthUser(req);
    const id = req.nextUrl.searchParams.get('id') ?? '';
    if (!isValidObjectId(id)) {
      return jsonError('Invalid combo ID', 400);
    }

    await connectDB();
    const deleted = await MealCombo.findOneAndDelete({ _id: id, userId: user._id });
    if (!deleted) {
      return jsonError('Meal combo not found', 404);
    }

    return jsonOk({ deletedId: id });
  } catch (error) {
    return handleApiError(error);
  }
}
