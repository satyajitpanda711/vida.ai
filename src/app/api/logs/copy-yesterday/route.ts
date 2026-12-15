import { NextRequest } from 'next/server';
import { z } from 'zod';
import { connectDB } from '@/lib/mongodb';
import { FoodLog } from '@/models/FoodLog';
import { requireAuthUser } from '@/lib/auth';
import { handleApiError, jsonError, jsonOk } from '@/lib/api-response';

const CopyYesterdaySchema = z.object({
  targetDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  mealType: z.enum(['breakfast', 'lunch', 'dinner', 'snack']).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuthUser(req);
    const body = await req.json().catch(() => ({}));
    const parsed = CopyYesterdaySchema.parse(body);

    const targetDateStr = parsed.targetDate ?? new Date().toISOString().slice(0, 10);
    const targetDay = new Date(`${targetDateStr}T12:00:00.000Z`);
    if (Number.isNaN(targetDay.getTime())) {
      return jsonError('Invalid targetDate', 400);
    }

    const yesterday = new Date(targetDay);
    yesterday.setUTCDate(yesterday.getUTCDate() - 1);
    const yesterdayStr = yesterday.toISOString().slice(0, 10);

    const yStart = new Date(`${yesterdayStr}T00:00:00.000Z`);
    const yEnd = new Date(`${yesterdayStr}T23:59:59.999Z`);

    await connectDB();

    const query: Record<string, unknown> = {
      userId: user._id,
      loggedAt: { $gte: yStart, $lte: yEnd },
    };
    if (parsed.mealType) {
      query.mealType = parsed.mealType;
    }

    const yesterdayLogs = await FoodLog.find(query);
    if (yesterdayLogs.length === 0) {
      return jsonError(
        `No ${parsed.mealType ?? 'food'} logs found for ${yesterdayStr}`,
        404
      );
    }

    const copied = await FoodLog.insertMany(
      yesterdayLogs.map((item) => ({
        userId: user._id,
        barcode: item.barcode,
        productName: item.productName,
        brand: item.brand,
        mealType: item.mealType,
        servings: item.servings,
        basis: item.basis,
        gramsConsumed: item.gramsConsumed,
        nutrientSnapshot: item.nutrientSnapshot,
        sourceReferenceSnapshot: item.sourceReferenceSnapshot,
        loggedAt: targetDay,
      }))
    );

    return jsonOk({ copiedCount: copied.length, logs: copied }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
