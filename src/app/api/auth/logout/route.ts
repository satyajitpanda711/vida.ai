import { NextRequest } from 'next/server';
import { clearAuthCookies, requireAuthUser } from '@/lib/auth';
import { jsonOk } from '@/lib/api-response';

export async function POST(req: NextRequest) {
  try {
    // Best-effort tokenVersion bump to invalidate any outstanding refresh tokens
    const user = await requireAuthUser(req).catch(() => null);
    if (user) {
      user.tokenVersion += 1;
      await user.save();
    }
  } catch {
    // Ignore errors during logout
  }

  const response = jsonOk({ loggedOut: true });
  clearAuthCookies(response);
  return response;
}
