/**
 * Fetch with error handling. Errors come back as an ApiError with a plain message, and for bad
 * input a message for each field. When the server can't be reached, the server banner shows.
 *
 * Every request carries the sign-in token and the browser's time zone, so the server knows who
 * is asking and what day it is for them. A 401 means the session has ended: the sign-in screen
 * shows at once.
 */
import { accessToken, endSession } from '../auth/session';

export const SESSION_ENDED = 'Your session has ended. Sign in again.';

export class ApiError extends Error {
  readonly status: number;
  readonly fieldErrors: Record<string, string>;

  constructor(status: number, message: string, fieldErrors: Record<string, string> = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

export class ServerUnreachableError extends Error {
  constructor() {
    super("Can't reach Accountable's server. Check that it's still running.");
    this.name = 'ServerUnreachableError';
  }
}

// Whether the server answered the last request, for the server banner.
type Listener = () => void;
let reachable = true;
const listeners = new Set<Listener>();

function setReachable(value: boolean) {
  if (reachable === value) return;
  reachable = value;
  listeners.forEach((listener) => listener());
}

export const serverStatus = {
  isReachable: () => reachable,
  subscribe(listener: Listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  /** Ask the server whether it's back. */
  async check(): Promise<boolean> {
    try {
      const response = await fetch('/api/health');
      setReachable(response.ok);
    } catch {
      setReachable(false);
    }
    return reachable;
  },
};

type Options = {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  /** Stops the request. It then fails with the browser's AbortError, and the server isn't marked unreachable. */
  signal?: AbortSignal;
};

/** The browser's time zone, such as "Europe/Paris". */
export function timeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

async function requestHeaders(body: unknown): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'X-Time-Zone': timeZone() };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const token = await accessToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

export async function apiRequest<T>(
  path: string,
  { method = 'GET', body, signal }: Options = {},
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: await requestHeaders(body),
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    setReachable(false);
    throw new ServerUnreachableError();
  }

  const text = await response.text();
  const data = text ? safeJson(text) : null;
  if (isUnreachable(response.status, text, data)) {
    setReachable(false);
    throw new ServerUnreachableError();
  }
  setReachable(true);

  if (response.status === 401) {
    void endSession();
    throw new ApiError(401, SESSION_ENDED);
  }

  if (!response.ok) {
    const detail =
      data && typeof data === 'object'
        ? (data as { detail?: unknown; errors?: Record<string, string> })
        : {};
    const message =
      typeof detail.detail === 'string' ? detail.detail : 'Something went wrong. Try again.';
    throw new ApiError(response.status, message, detail.errors ?? {});
  }
  return data as T;
}

/**
 * The dev server's proxy answers 500 with no body, or 502 to 504, when the backend is down, and
 * so does Render. A 502 to 504 with Accountable's own JSON `detail` is the server's answer, such
 * as the Copilot saying OpenRouter isn't answering.
 */
function isUnreachable(status: number, text: string, data: unknown): boolean {
  if (status === 500) return !text;
  return [502, 503, 504].includes(status) && !hasDetail(data);
}

function hasDetail(data: unknown): boolean {
  return (
    typeof data === 'object' &&
    data !== null &&
    typeof (data as { detail?: unknown }).detail === 'string'
  );
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/** The plain message for any error, for a toast. */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    const fields = Object.values(error.fieldErrors);
    return fields.length ? fields.join('. ') : error.message;
  }
  if (error instanceof Error) return error.message;
  return 'Something went wrong. Try again.';
}
