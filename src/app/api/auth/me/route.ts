import { NextRequest } from 'next/server';
import { requireAuthUser, sanitizeUser } from '@/lib/auth';
import { UpdateProfileSchema } from '@/lib/schemas';
import { handleApiError, jsonOk } from '@/lib/api-response';

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuthUser(req);
    return jsonOk({ user: sanitizeUser(user) });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await requireAuthUser(req);
    const body = await req.json();
    const parsed = UpdateProfileSchema.parse(body);

    if (parsed.name !== undefined) user.name = parsed.name;
    if (parsed.dailyCalorieGoal !== undefined) user.dailyCalorieGoal = parsed.dailyCalorieGoal;
    if (parsed.macroGoals !== undefined) user.macroGoals = parsed.macroGoals;
    if (parsed.dietaryPreferences !== undefined) {
      user.dietaryPreferences = parsed.dietaryPreferences;
    }
    if (parsed.dailyWaterGoalMl !== undefined) {
      user.dailyWaterGoalMl = parsed.dailyWaterGoalMl;
    }
    if (parsed.livingSetup !== undefined) {
      user.livingSetup = parsed.livingSetup;
    }
    if (parsed.biometrics !== undefined) {
      user.biometrics = {
        ...(user.biometrics ?? {}),
        ...parsed.biometrics,
      };
    }

    await user.save();
    return jsonOk({ user: sanitizeUser(user) });
  } catch (error) {
    return handleApiError(error);
  }
}
