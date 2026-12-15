import { NextRequest } from 'next/server';
import { connectDB } from '@/lib/mongodb';
import { User } from '@/models/User';
import { LoginSchema } from '@/lib/schemas';
import {
  sanitizeUser,
  setAuthCookies,
  signAccessToken,
  signRefreshToken,
  verifyPassword,
} from '@/lib/auth';
import { handleApiError, jsonError, jsonOk } from '@/lib/api-response';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = LoginSchema.parse(body);

    await connectDB();

    const user = await User.findOne({ email: parsed.email });
    if (!user) {
      return jsonError('Invalid email or password', 401);
    }

    const valid = await verifyPassword(parsed.password, user.passwordHash);
    if (!valid) {
      return jsonError('Invalid email or password', 401);
    }

    const accessToken = await signAccessToken(user._id.toString(), user.email);
    const refreshToken = await signRefreshToken(user._id.toString(), user.tokenVersion);

    const response = jsonOk({
      user: sanitizeUser(user),
      accessTokenExpiresInSeconds: 15 * 60,
    });

    setAuthCookies(response, accessToken, refreshToken);
    return response;
  } catch (error) {
    return handleApiError(error);
  }
}
