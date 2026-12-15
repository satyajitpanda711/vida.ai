import { NextRequest } from 'next/server';
import { connectDB } from '@/lib/mongodb';
import { SavedFood } from '@/models/SavedFood';
import { requireAuthUser } from '@/lib/auth';
import { CreateSavedFoodSchema } from '@/lib/schemas';
import { handleApiError, jsonOk } from '@/lib/api-response';

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuthUser(req);
    await connectDB();

    const staples = await SavedFood.find({ userId: user._id })
      .sort({ usageCount: -1, lastUsedAt: -1 })
      .limit(50);

    return jsonOk({ staples });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuthUser(req);
    const body = await req.json();
    const parsed = CreateSavedFoodSchema.parse(body);

    await connectDB();

    const staple = await SavedFood.create({
      userId: user._id,
      name: parsed.name,
      brand: parsed.brand ?? '',
      portionLabel: parsed.portionLabel,
      defaultMealType: parsed.defaultMealType,
      source: parsed.source,
      nutrients: parsed.nutrients,
      usageCount: 1,
      lastUsedAt: new Date(),
    });

    return jsonOk({ staple }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
