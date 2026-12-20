import { NextRequest } from 'next/server';
import { connectDB } from '@/lib/mongodb';
import { User } from '@/models/User';
import { WeightLog } from '@/models/WeightLog';
import { RegisterSchema } from '@/lib/schemas';
import {
  hashPassword,
  sanitizeUser,
  setAuthCookies,
  signAccessToken,
  signRefreshToken,
} from '@/lib/auth';
import { handleApiError, jsonError, jsonOk } from '@/lib/api-response';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = RegisterSchema.parse(body);

    await connectDB();

    const existing = await User.findOne({ email: parsed.email });
    if (existing) {
      return jsonError('An account with this email already exists', 409);
    }

    const passwordHash = await hashPassword(parsed.password);
    const user = await User.create({
      name: parsed.name,
      email: parsed.email,
      passwordHash,
      ...(parsed.dailyCalorieGoal !== undefined
        ? { dailyCalorieGoal: parsed.dailyCalorieGoal }
        : {}),
      ...(parsed.macroGoals ? { macroGoals: parsed.macroGoals } : {}),
      ...(parsed.dietaryPreferences
        ? { dietaryPreferences: parsed.dietaryPreferences }
        : {}),
      ...(parsed.dailyWaterGoalMl !== undefined
        ? { dailyWaterGoalMl: parsed.dailyWaterGoalMl }
        : {}),
      ...(parsed.livingSetup ? { livingSetup: parsed.livingSetup } : {}),
      ...(parsed.biometrics ? { biometrics: parsed.biometrics } : {}),
    });

    if (parsed.biometrics?.weightKg) {
      await WeightLog.create({
        userId: user._id,
        weightKg: parsed.biometrics.weightKg,
        note: 'Starting weight',
      });
    }

    const accessToken = await signAccessToken(user._id.toString(), user.email);
    const refreshToken = await signRefreshToken(user._id.toString(), user.tokenVersion);

    const response = jsonOk(
      {
        user: sanitizeUser(user),
        accessTokenExpiresInSeconds: 15 * 60,
      },
      201
    );

    setAuthCookies(response, accessToken, refreshToken);
    return response;
  } catch (error) {
    return handleApiError(error);
  }
}
