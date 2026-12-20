import { NextRequest } from 'next/server';
import { isValidObjectId } from 'mongoose';
import { z } from 'zod';
import { connectDB } from '@/lib/mongodb';
import { MessMenu } from '@/models/MessMenu';
import { requireAuthUser } from '@/lib/auth';
import { MessMenuExtractSchema } from '@/lib/schemas';
import { handleApiError, jsonError, jsonOk } from '@/lib/api-response';

const SaveMessMenuSchema = z.object({
  templateName: z.string().trim().min(1).max(80).default('Regular Mess'),
  days: MessMenuExtractSchema.shape.days,
  setActive: z.boolean().default(true),
});

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuthUser(req);
    await connectDB();

    const menus = await MessMenu.find({ userId: user._id }).sort({
      isActive: -1,
      updatedAt: -1,
    });
    const activeMenu = menus.find((m) => m.isActive) ?? menus[0] ?? null;

    return jsonOk({ activeMenu, menus });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuthUser(req);
    const body = await req.json();
    const parsed = SaveMessMenuSchema.parse(body);

    await connectDB();
    if (parsed.setActive) {
      await MessMenu.updateMany({ userId: user._id }, { $set: { isActive: false } });
    }

    const menu = await MessMenu.create({
      userId: user._id,
      templateName: parsed.templateName,
      isActive: parsed.setActive,
      days: parsed.days,
    });

    return jsonOk({ menu }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await requireAuthUser(req);
    const id = req.nextUrl.searchParams.get('id') ?? '';
    if (!isValidObjectId(id)) {
      return jsonError('Invalid mess menu ID', 400);
    }

    await connectDB();
    await MessMenu.updateMany({ userId: user._id }, { $set: { isActive: false } });
    const activated = await MessMenu.findOneAndUpdate(
      { _id: id, userId: user._id },
      { $set: { isActive: true } },
      { new: true }
    );

    if (!activated) {
      return jsonError('Mess menu template not found', 404);
    }

    return jsonOk({ menu: activated });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const user = await requireAuthUser(req);
    const id = req.nextUrl.searchParams.get('id') ?? '';
    if (!isValidObjectId(id)) {
      return jsonError('Invalid mess menu ID', 400);
    }

    await connectDB();
    const deleted = await MessMenu.findOneAndDelete({ _id: id, userId: user._id });
    if (!deleted) {
      return jsonError('Mess menu template not found', 404);
    }

    return jsonOk({ deletedId: id });
  } catch (error) {
    return handleApiError(error);
  }
}
