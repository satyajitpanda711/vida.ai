import { NextRequest } from 'next/server';
import { isValidObjectId } from 'mongoose';
import { connectDB } from '@/lib/mongodb';
import { WeightLog } from '@/models/WeightLog';
import { requireAuthUser } from '@/lib/auth';
import { CreateWeightLogSchema } from '@/lib/schemas';
import { handleApiError, jsonError, jsonOk } from '@/lib/api-response';

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuthUser(req);
    await connectDB();

    const logs = await WeightLog.find({ userId: user._id })
      .sort({ loggedAt: -1 })
      .limit(60);

    return jsonOk({ logs });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuthUser(req);
    const body = await req.json();
    const parsed = CreateWeightLogSchema.parse(body);

    await connectDB();
    const log = await WeightLog.create({
      userId: user._id,
      weightKg: parsed.weightKg,
      note: parsed.note ?? '',
      loggedAt: parsed.loggedAt ? new Date(parsed.loggedAt) : new Date(),
    });

    return jsonOk({ log }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const user = await requireAuthUser(req);
    const id = req.nextUrl.searchParams.get('id') ?? '';
    if (!isValidObjectId(id)) {
      return jsonError('Invalid weight log ID', 400);
    }

    await connectDB();
    const deleted = await WeightLog.findOneAndDelete({ _id: id, userId: user._id });
    if (!deleted) {
      return jsonError('Weight log not found', 404);
    }

    return jsonOk({ deletedId: id });
  } catch (error) {
    return handleApiError(error);
  }
}
