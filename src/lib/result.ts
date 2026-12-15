export type ApiErrorKind = 'network' | 'not_found' | 'validation' | 'auth' | 'conflict' | 'unknown';

export interface ApiError {
  kind: ApiErrorKind;
  message: string;
  code?: string;
}

export type ApiResult<T> = { ok: true; data: T } | { ok: false; error: ApiError };

export function ok<T>(data: T): ApiResult<T> {
  return { ok: true, data };
}

export function fail<T = never>(kind: ApiErrorKind, message: string, code?: string): ApiResult<T> {
  return {
    ok: false,
    error: {
      kind,
      message: displayMessage(message, 'Something went wrong'),
      code,
    },
  };
}

/** Never surface the string "undefined" or a blank error to the UI. */
export function displayMessage(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  if (!trimmed || trimmed === 'undefined' || trimmed === 'null') return fallback;
  return trimmed;
}

const NETWORK_MESSAGE = "Can't reach the service right now — try again soon";

export function networkMessage(): string {
  return NETWORK_MESSAGE;
}

export function classifyError(error: unknown): ApiError {
  const record = (error ?? {}) as { message?: unknown; code?: unknown; name?: unknown };
  const code = typeof record.code === 'string' ? record.code : undefined;
  const name = typeof record.name === 'string' ? record.name : '';
  const raw = typeof record.message === 'string' ? record.message.trim() : '';

  if (code === 'PGRST116' || code === 'not-found') {
    return { kind: 'not_found', message: 'Not found', code };
  }

  if (code === '23505' || code === 'already-exists') {
    return { kind: 'conflict', message: 'That email is already invited', code };
  }

  if (
    code === 'auth/network-request-failed' ||
    code === 'unavailable' ||
    code === 'deadline-exceeded'
  ) {
    return { kind: 'network', message: NETWORK_MESSAGE, code };
  }

  if (code === 'auth/email-already-in-use') {
    return { kind: 'auth', message: 'User already registered', code };
  }

  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found' ||
    code === 'auth/invalid-email'
  ) {
    return { kind: 'auth', message: 'Invalid login credentials', code };
  }

  if (code === 'permission-denied' || code === 'unauthenticated' || code?.startsWith('auth/')) {
    return {
      kind: 'auth',
      message: displayMessage(raw, 'You do not have access to that.'),
      code,
    };
  }

  const network =
    name === 'TypeError' ||
    /failed to fetch|networkerror|network request failed|load failed|enotfound|fetch failed/i.test(
      raw,
    );

  if (network) {
    return { kind: 'network', message: NETWORK_MESSAGE, code };
  }

  if (/invalid login|invalid credentials|email not confirmed/i.test(raw)) {
    return { kind: 'auth', message: raw, code };
  }

  return { kind: 'unknown', message: displayMessage(raw, 'Something went wrong'), code };
}

export function asApiError<T>(error: unknown): ApiResult<T> {
  const classified = classifyError(error);
  return fail(classified.kind, classified.message, classified.code);
}
