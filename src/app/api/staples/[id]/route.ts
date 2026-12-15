import { NextRequest } from 'next/server';
import { isValidObjectId } from 'mongoose';
import { connectDB } from '@/lib/mongodb';
import { SavedFood } from '@/models/SavedFood';
import { requireAuthUser } from '@/lib/auth';
import { handleApiError, jsonError, jsonOk } from '@/lib/api-response';

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuthUser(req);
    const { id } = await context.params;

    if (!isValidObjectId(id)) {
      return jsonError('Invalid staple ID', 400);
    }

    await connectDB();
    const deleted = await SavedFood.findOneAndDelete({
      _id: id,
      userId: user._id,
    });

    if (!deleted) {
      return jsonError('Saved staple not found', 404);
    }

    return jsonOk({ deletedId: id });
  } catch (error) {
    return handleApiError(error);
  }
}
