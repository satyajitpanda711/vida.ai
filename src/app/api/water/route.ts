import { NextRequest } from 'next/server';
import { connectDB } from '@/lib/mongodb';
import { WaterLog } from '@/models/WaterLog';
import { requireAuthUser } from '@/lib/auth';
import { CreateWaterLogSchema } from '@/lib/schemas';
import { handleApiError, jsonError, jsonOk } from '@/lib/api-response';

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuthUser(req);
    await connectDB();

    const dateParam =
      req.nextUrl.searchParams.get('date') ?? new Date().toISOString().slice(0, 10);
    const start = new Date(`${dateParam}T00:00:00.000Z`);
    const end = new Date(`${dateParam}T23:59:59.999Z`);
    if (Number.isNaN(start.getTime())) {
      return jsonError('Invalid date format. Use YYYY-MM-DD.', 400);
    }

    const logs = await WaterLog.find({
      userId: user._id,
      loggedAt: { $gte: start, $lte: end },
    }).sort({ loggedAt: -1 });

    const totalMl = logs.reduce((acc, l) => acc + l.amountMl, 0);

    return jsonOk({
      date: dateParam,
      totalMl,
      goalMl: user.dailyWaterGoalMl ?? 2500,
      logs,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuthUser(req);
    const body = await req.json();
    const parsed = CreateWaterLogSchema.parse(body);

    await connectDB();
    const log = await WaterLog.create({
      userId: user._id,
      amountMl: parsed.amountMl,
      loggedAt: parsed.loggedAt ? new Date(parsed.loggedAt) : new Date(),
    });

    return jsonOk({ log }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
