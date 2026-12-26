export type FailureKind =
  | 'network'
  | 'timeout'
  | 'rate_limit'
  | 'invalid_ai'
  | 'database'
  | 'not_found'
  | 'server'
  | 'unknown';

export interface ClassifiedFailure {
  kind: FailureKind;
  title: string;
  message: string;
  retryable: boolean;
}

export function classifyApiFailure(input: {
  status?: number;
  error?: string | null;
  isTimeout?: boolean;
  isNetwork?: boolean;
}): ClassifiedFailure {
  const raw = (input.error ?? '').toLowerCase();

  if (input.isTimeout || raw.includes('timeout') || raw.includes('aborted')) {
    return {
      kind: 'timeout',
      title: 'Request timed out',
      message:
        'The analysis took longer than expected. Your inputs and photo are preserved — you can retry or enter nutrition manually.',
      retryable: true,
    };
  }

  if (input.isNetwork || raw.includes('network') || raw.includes('failed to fetch')) {
    return {
      kind: 'network',
      title: 'Connection interrupted',
      message:
        'We could not reach the server. Check your internet connection and retry — your data has not been lost.',
      retryable: true,
    };
  }

  if (input.status === 429 || raw.includes('rate limit') || raw.includes('too many')) {
    return {
      kind: 'rate_limit',
      title: 'Temporarily rate-limited',
      message:
        'Too many requests in a short window. Wait a few seconds before retrying, or enter nutrition values manually.',
      retryable: true,
    };
  }

  if (
    raw.includes('json') ||
    raw.includes('zod') ||
    raw.includes('schema') ||
    raw.includes('ai') ||
    input.status === 422
  ) {
    return {
      kind: 'invalid_ai',
      title: 'Could not structure AI response',
      message:
        'The AI returned an incomplete or unexpected format. Try adding clearer meal details, retrying, or entering values manually.',
      retryable: true,
    };
  }

  if (
    raw.includes('mongo') ||
    raw.includes('database') ||
    raw.includes('econnrefused') ||
    input.status === 503
  ) {
    return {
      kind: 'database',
      title: 'Database temporarily unavailable',
      message:
        'Our storage service could not be reached right now. Your inputs are preserved so you can retry shortly.',
      retryable: true,
    };
  }

  if (input.status === 404) {
    return {
      kind: 'not_found',
      title: 'Not found in current database',
      message: input.error || 'This item is not in our current database yet.',
      retryable: false,
    };
  }

  if (input.status && input.status >= 500) {
    return {
      kind: 'server',
      title: 'Server error',
      message:
        input.error || 'Something went wrong on our side. Your inputs are preserved — please retry.',
      retryable: true,
    };
  }

  return {
    kind: 'unknown',
    title: 'Analysis could not be completed',
    message: input.error || 'Please retry or enter nutrition details manually.',
    retryable: true,
  };
}
