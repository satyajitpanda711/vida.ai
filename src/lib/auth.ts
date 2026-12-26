import { SignJWT, jwtVerify } from 'jose';
import bcrypt from 'bcryptjs';
import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/mongodb';
import { User, type IUser } from '@/models/User';

export const ACCESS_COOKIE_NAME = 'vida_access_token';
export const REFRESH_COOKIE_NAME = 'vida_refresh_token';

const ACCESS_TTL_SECONDS = 30 * 24 * 60 * 60; // 30 days
const REFRESH_TTL_SECONDS = 30 * 24 * 60 * 60; // 30 days

const JWT_ISSUER = 'vida-ai';
const JWT_AUDIENCE = 'vida-ai-api';

export interface AccessTokenPayload {
  sub: string;
  email: string;
  type: 'access';
}

export interface RefreshTokenPayload {
  sub: string;
  tokenVersion: number;
  type: 'refresh';
}

function getAccessSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error('JWT_SECRET must be set and at least 16 characters long.');
  }
  return new TextEncoder().encode(secret);
}

function getRefreshSecret(): Uint8Array {
  const secret = process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error('JWT_REFRESH_SECRET (or JWT_SECRET) must be set.');
  }
  return new TextEncoder().encode(secret);
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function signAccessToken(userId: string, email: string): Promise<string> {
  return new SignJWT({ email, type: 'access' })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(userId)
    .setIssuer(JWT_ISSUER)
    .setAudience(JWT_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(`${ACCESS_TTL_SECONDS}s`)
    .sign(getAccessSecret());
}

export async function signRefreshToken(userId: string, tokenVersion: number): Promise<string> {
  return new SignJWT({ tokenVersion, type: 'refresh' })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(userId)
    .setIssuer(JWT_ISSUER)
    .setAudience(JWT_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(`${REFRESH_TTL_SECONDS}s`)
    .sign(getRefreshSecret());
}

export async function verifyAccessToken(token: string): Promise<AccessTokenPayload> {
  const { payload } = await jwtVerify(token, getAccessSecret(), {
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE,
  });

  if (payload.type !== 'access' || typeof payload.sub !== 'string' || typeof payload.email !== 'string') {
    throw new Error('UNAUTHORIZED');
  }

  return {
    sub: payload.sub,
    email: payload.email,
    type: 'access',
  };
}

export async function verifyRefreshToken(token: string): Promise<RefreshTokenPayload> {
  const { payload } = await jwtVerify(token, getRefreshSecret(), {
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE,
  });

  if (
    payload.type !== 'refresh' ||
    typeof payload.sub !== 'string' ||
    typeof payload.tokenVersion !== 'number'
  ) {
    throw new Error('UNAUTHORIZED');
  }

  return {
    sub: payload.sub,
    tokenVersion: payload.tokenVersion,
    type: 'refresh',
  };
}

export function setAuthCookies(
  response: NextResponse,
  accessToken: string,
  refreshToken: string
): void {
  const isProd = process.env.NODE_ENV === 'production';

  response.cookies.set(ACCESS_COOKIE_NAME, accessToken, {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    path: '/',
    maxAge: ACCESS_TTL_SECONDS,
  });

  response.cookies.set(REFRESH_COOKIE_NAME, refreshToken, {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    path: '/api/auth',
    maxAge: REFRESH_TTL_SECONDS,
  });
}

export function clearAuthCookies(response: NextResponse): void {
  const isProd = process.env.NODE_ENV === 'production';

  response.cookies.set(ACCESS_COOKIE_NAME, '', {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });

  response.cookies.set(REFRESH_COOKIE_NAME, '', {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    path: '/api/auth',
    maxAge: 0,
  });
}

/**
 * Extracts and verifies the short-lived access token from Authorization header or HTTP-only cookie.
 */
export async function requireAuthUser(req: NextRequest): Promise<IUser> {
  const authHeader = req.headers.get('authorization');
  let token: string | undefined;

  if (authHeader?.startsWith('Bearer ')) {
    token = authHeader.slice(7).trim();
  }

  if (!token) {
    const cookieStore = await cookies();
    token = cookieStore.get(ACCESS_COOKIE_NAME)?.value;
  }

  if (!token) {
    throw new Error('UNAUTHORIZED');
  }

  let payload: AccessTokenPayload;
  try {
    payload = await verifyAccessToken(token);
  } catch {
    throw new Error('UNAUTHORIZED');
  }

  await connectDB();
  const user = await User.findById(payload.sub);
  if (!user) {
    throw new Error('UNAUTHORIZED');
  }

  return user;
}

export function sanitizeUser(user: IUser) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    dailyCalorieGoal: user.dailyCalorieGoal,
    macroGoals: user.macroGoals,
    dietaryPreferences: user.dietaryPreferences,
    dailyWaterGoalMl: user.dailyWaterGoalMl ?? 2500,
    livingSetup: user.livingSetup ?? 'home_kitchen',
    biometrics: user.biometrics ?? null,
    createdAt: user.createdAt,
  };
}
