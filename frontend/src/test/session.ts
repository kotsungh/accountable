import { SESSION_STORAGE_KEY, resetSession } from '../auth/session';

/** Where the tests' stand-in for Supabase is. The fake server answers it by its full address. */
export const TEST_SUPABASE_URL = 'https://test-project.supabase.example';
export const TEST_AUTH_URL = `${TEST_SUPABASE_URL}/auth/v1`;
export const TEST_TOKEN = 'test-access-token';

/** What /api/sign-in-config answers in every test. */
export const signInConfig = { url: TEST_SUPABASE_URL, publishable_key: 'sb_publishable_test' };

export const testUser = {
  id: 'user-alex',
  aud: 'authenticated',
  role: 'authenticated',
  email: 'alex@tester.example',
  user_metadata: { display_name: 'Alex Tester' },
  app_metadata: { provider: 'email' },
  created_at: '2026-01-01T00:00:00Z',
};

/** What GET /api/me answers for the test person. */
export const testMe = { name: 'Alex Tester', initials: 'AT', email: 'alex@tester.example' };

/** A session as Supabase Auth answers a sign-in, good for a day. */
export function aSession(token = TEST_TOKEN) {
  const expiresIn = 24 * 60 * 60;
  return {
    access_token: token,
    token_type: 'bearer',
    expires_in: expiresIn,
    expires_at: Math.floor(Date.now() / 1000) + expiresIn,
    refresh_token: 'test-refresh-token',
    user: testUser,
  };
}

/** Each test starts as a new page would, signed in, as if from an earlier visit. */
export function startSignedIn() {
  resetSession();
  localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(aSession()));
}

/** For a test that starts signed out: call it before rendering. */
export function startSignedOut() {
  resetSession();
  localStorage.removeItem(SESSION_STORAGE_KEY);
}
