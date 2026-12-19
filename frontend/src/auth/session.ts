/**
 * The sign-in session: signing in and out, the current token, and the session ending.
 *
 * Supabase's own client (`@supabase/auth-js`) keeps the session in local storage, renews the
 * token before it runs out and keeps tabs in step. Where it signs in comes from the backend's
 * /api/sign-in-config: Supabase for the team, or the backend itself with the test sign-in.
 */
import { AuthApiError, AuthClient, type GoTrueClient } from '@supabase/auth-js';
import { useSyncExternalStore } from 'react';

/** Where this browser keeps the session. */
export const SESSION_STORAGE_KEY = 'accountable.session';

/** Why the sign-in screen shows: signed out on purpose, or the session ended on its own. */
export type EndReason = 'signed-out' | 'ended' | null;

export type SessionState = {
  status: 'starting' | 'signed-in' | 'signed-out';
  reason: EndReason;
};

export type SignInResult = 'signed-in' | 'wrong-password' | 'unreachable';

type SignInConfig = { url: string; publishable_key: string };

let state: SessionState = { status: 'starting', reason: null };
let client: Promise<GoTrueClient> | null = null;
const listeners = new Set<() => void>();

function setState(next: SessionState) {
  if (next.status === state.status && next.reason === state.reason) return;
  state = next;
  listeners.forEach((listener) => listener());
}

async function loadConfig(): Promise<SignInConfig> {
  const response = await fetch('/api/sign-in-config');
  if (!response.ok) throw new Error(`The sign-in settings answered ${response.status}`);
  return (await response.json()) as SignInConfig;
}

async function makeClient(): Promise<GoTrueClient> {
  const config = await loadConfig();
  // A path, such as the test sign-in's, is on this server.
  const base = new URL(config.url, window.location.origin).href.replace(/\/$/, '');
  const auth = new AuthClient({
    url: `${base}/auth/v1`,
    headers: { apikey: config.publishable_key },
    storageKey: SESSION_STORAGE_KEY,
    detectSessionInUrl: false,
  });
  // Once signed out, only signIn() signs in again: an event about the old session can still
  // arrive after the server has refused its token.
  auth.onAuthStateChange((_event, session) => {
    if (state.status === 'starting')
      setState({ status: session ? 'signed-in' : 'signed-out', reason: null });
    // Signed out in another tab, or the token couldn't be renewed: the session has ended.
    else if (!session && state.status === 'signed-in')
      setState({ status: 'signed-out', reason: 'ended' });
  });
  return auth;
}

/** The Supabase Auth client, made once. A failed start is tried again next time. */
function authClient(): Promise<GoTrueClient> {
  if (!client) {
    client = makeClient().catch((error: unknown) => {
      client = null;
      throw error;
    });
  }
  return client;
}

/** Finds out whether this browser is signed in. Safe to call more than once. */
export async function startSession(): Promise<void> {
  try {
    const auth = await authClient();
    const { data } = await auth.getSession();
    setState(
      data.session ? { status: 'signed-in', reason: null } : { ...state, status: 'signed-out' },
    );
  } catch {
    setState({ ...state, status: 'signed-out' });
  }
}

/** The current token, renewed first if it's about to run out, or null when signed out. */
export async function accessToken(): Promise<string | null> {
  try {
    const { data } = await (await authClient()).getSession();
    return data.session?.access_token ?? null;
  } catch {
    return null;
  }
}

export async function signIn(email: string, password: string): Promise<SignInResult> {
  let auth: GoTrueClient;
  try {
    auth = await authClient();
  } catch {
    return 'unreachable';
  }
  const { error } = await auth.signInWithPassword({ email, password });
  if (!error) {
    setState({ status: 'signed-in', reason: null });
    return 'signed-in';
  }
  const wrong =
    error instanceof AuthApiError && (error.code === 'invalid_credentials' || error.status === 400);
  return wrong ? 'wrong-password' : 'unreachable';
}

async function forgetSession(reason: EndReason): Promise<void> {
  // Shown first, so nothing waits on the network to leave the page.
  setState({ status: 'signed-out', reason });
  try {
    await (await authClient()).signOut({ scope: 'local' });
  } catch {
    // The session is forgotten in this browser even if Supabase can't be told.
  }
}

/** Signs out in this browser. */
export function signOut(): Promise<void> {
  return forgetSession('signed-out');
}

/** The server refused the token: the session has ended. */
export function endSession(): Promise<void> {
  if (state.status === 'signed-out') return Promise.resolve();
  return forgetSession('ended');
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function snapshot() {
  return state;
}

/** Whether this browser is signed in, redrawing when that changes. */
export function useSession(): SessionState {
  return useSyncExternalStore(subscribe, snapshot);
}

/** Starts again from nothing, as a new page would. For tests. */
export function resetSession() {
  void client?.then((auth) => auth.stopAutoRefresh()).catch(() => {});
  client = null;
  state = { status: 'starting', reason: null };
}
