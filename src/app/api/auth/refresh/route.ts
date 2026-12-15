import { cookies } from 'next/headers';
import { connectDB } from '@/lib/mongodb';
import { User } from '@/models/User';
import {
  REFRESH_COOKIE_NAME,
  clearAuthCookies,
  sanitizeUser,
  setAuthCookies,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '@/lib/auth';
import { handleApiError, jsonError, jsonOk } from '@/lib/api-response';

export async function POST() {
  try {
    const cookieStore = await cookies();
    const refreshToken = cookieStore.get(REFRESH_COOKIE_NAME)?.value;

    if (!refreshToken) {
      return jsonError('Refresh token missing', 401);
    }

    let payload;
    try {
      payload = await verifyRefreshToken(refreshToken);
    } catch {
      const res = jsonError('Invalid or expired refresh token', 401);
      clearAuthCookies(res);
      return res;
    }

    await connectDB();
    const user = await User.findById(payload.sub);
    if (!user || user.tokenVersion !== payload.tokenVersion) {
      const res = jsonError('Refresh token revoked', 401);
      clearAuthCookies(res);
      return res;
    }

    // Rotate tokens by incrementing tokenVersion
    user.tokenVersion += 1;
    await user.save();

    const newAccessToken = await signAccessToken(user._id.toString(), user.email);
    const newRefreshToken = await signRefreshToken(user._id.toString(), user.tokenVersion);

    const response = jsonOk({
      user: sanitizeUser(user),
      accessTokenExpiresInSeconds: 15 * 60,
    });

    setAuthCookies(response, newAccessToken, newRefreshToken);
    return response;
  } catch (error) {
    return handleApiError(error);
  }
}
