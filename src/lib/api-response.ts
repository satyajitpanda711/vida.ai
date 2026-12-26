import { NextResponse } from 'next/server';
import { ZodError } from 'zod';

export function jsonOk<T>(data: T, status = 200) {
  return NextResponse.json({ ok: true, data }, { status });
}

export function jsonError(message: string, status = 400, details?: unknown) {
  return NextResponse.json(
    {
      ok: false,
      error: {
        message,
        ...(details !== undefined ? { details } : {}),
      },
    },
    { status }
  );
}

export function handleApiError(error: unknown) {
  if (error instanceof ZodError) {
    return jsonError('Validation failed', 400, error.flatten());
  }
  if (error instanceof Error) {
    if (error.message === 'UNAUTHORIZED') {
      return jsonError('Authentication required or token expired', 401);
    }
    if (process.env.NODE_ENV === 'production') {
      console.error('[API Error]', error.message);
      return jsonError('Internal server error. Please try again.', 500);
    }
    return jsonError(error.message, 500);
  }
  return jsonError('An unexpected error occurred', 500);
}
