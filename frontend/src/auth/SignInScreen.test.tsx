import { act, screen, within } from '@testing-library/react';
import { anOrganization } from '../test/fixtures';
import { fakeServer, renderApp, type FakeRoutes } from '../test/render';
import { TEST_AUTH_URL, aSession, startSignedOut } from '../test/session';
import { signOut } from './session';

const TOKEN_URL = `POST ${TEST_AUTH_URL}/token`;
const WRONG = "That email and password don't match an account.";
const UNREACHABLE =
  "Can't reach the sign-in service. Check your internet connection and try again.";

function server(routes: FakeRoutes = {}) {
  return fakeServer({
    'GET /api/organizations': { body: [anOrganization()] },
    'GET /api/organizations/industries': { body: [] },
    [TOKEN_URL]: { body: aSession('fresh-token') },
    [`POST ${TEST_AUTH_URL}/logout`]: { status: 204 },
    ...routes,
  });
}

const signInHeading = () => screen.findByRole('heading', { name: 'Sign in' });

async function fillIn(
  user: ReturnType<typeof renderApp>['user'],
  email = 'alex@tester.example',
  password = 'test-sign-in',
) {
  if (email) await user.type(screen.getByLabelText('Email'), email);
  if (password) await user.type(screen.getByLabelText('Password'), password);
}

describe('the sign-in screen', () => {
  beforeEach(() => startSignedOut());

  it('shows at any address when signed out, and opens that page once signed in', async () => {
    const { requests } = server();
    const { user } = renderApp('/organizations');
    expect(await signInHeading()).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Sections' })).not.toBeInTheDocument();
    expect(screen.getByText("Your team's customers and sales, in one place.")).toBeVisible();
    expect(screen.getByLabelText('Email')).toHaveFocus();
    expect(document.title).toBe('Sign in · Accountable');

    await fillIn(user);
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByRole('table', { name: 'Organizations' })).toBeInTheDocument();
    const signIn = requests.find((r) => r.path.endsWith('/token?grant_type=password'));
    expect(signIn?.body).toMatchObject({ email: 'alex@tester.example', password: 'test-sign-in' });
    expect(signIn?.headers.get('apikey')).toBe('sb_publishable_test');
    const list = requests.find((r) => r.path === '/api/organizations');
    expect(list?.headers.get('Authorization')).toBe('Bearer fresh-token');
  });

  it('signs in with Enter from the password field', async () => {
    server();
    const { user } = renderApp('/organizations');
    await signInHeading();
    await fillIn(user);
    await user.keyboard('{Enter}');
    expect(await screen.findByRole('table', { name: 'Organizations' })).toBeInTheDocument();
  });

  it('asks for the email and the password', async () => {
    const { requests } = server();
    const { user } = renderApp('/');
    await signInHeading();
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByText('Enter your email')).toBeVisible();
    expect(screen.getByText('Enter your password')).toBeVisible();
    expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true');

    await fillIn(user, '   ', '');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(screen.getByText('Enter your email')).toBeVisible();
    expect(requests.some((r) => r.path.includes('/token'))).toBe(false);
  });

  it('says "Signing in…" and can\'t be pressed again while Supabase answers', async () => {
    let answer: (reply: Response) => void = () => {};
    server();
    const { user } = renderApp('/organizations');
    await signInHeading();
    const realFetch = globalThis.fetch;
    vi.stubGlobal(
      'fetch',
      vi.fn((input: RequestInfo | URL, init?: RequestInit) =>
        String(input).includes('/token')
          ? new Promise<Response>((resolve) => (answer = resolve))
          : realFetch(input, init),
      ),
    );
    await fillIn(user);
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    const button = await screen.findByRole('button', { name: 'Signing in…' });
    expect(button).toBeDisabled();
    await act(async () => answer(new Response(JSON.stringify(aSession()), { status: 200 })));
    expect(await screen.findByRole('table', { name: 'Organizations' })).toBeInTheDocument();
  });

  it("keeps the email and empties the password when they don't match an account", async () => {
    server({
      [TOKEN_URL]: {
        status: 400,
        body: { code: 'invalid_credentials', msg: 'Invalid login credentials' },
      },
    });
    const { user } = renderApp('/');
    await signInHeading();
    await fillIn(user, 'alex@tester.example', 'wrong');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(WRONG);
    expect(screen.getByLabelText('Email')).toHaveValue('alex@tester.example');
    expect(screen.getByLabelText('Password')).toHaveValue('');
    expect(screen.getByLabelText('Password')).toHaveFocus();
  });

  it("says so when Supabase can't be reached", async () => {
    server({
      [TOKEN_URL]: () => {
        throw new TypeError('Failed to fetch');
      },
    });
    const { user } = renderApp('/');
    await signInHeading();
    await fillIn(user);
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(UNREACHABLE);
  });

  it("says so when the app's server can't give the sign-in settings", async () => {
    server({ 'GET /api/sign-in-config': { status: 502 } });
    const { user } = renderApp('/');
    await signInHeading();
    await fillIn(user);
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(UNREACHABLE);
  });
});

describe('the session', () => {
  it('ends when the server refuses the token, saying so, and the page forgets its records', async () => {
    server({ 'GET /api/organizations': { status: 401, body: { detail: 'Sign in to continue.' } } });
    renderApp('/organizations');
    expect(await signInHeading()).toBeInTheDocument();
    expect(screen.getByText('Your session has ended. Sign in again.')).toBeVisible();
  });

  it('ends on signing out: the records are forgotten and the screen says so', async () => {
    const { requests } = server();
    const { queryClient } = renderApp('/organizations');
    await screen.findByRole('table', { name: 'Organizations' });
    expect(queryClient.getQueryCache().getAll().length).toBeGreaterThan(0);

    await act(() => signOut());

    expect(await signInHeading()).toBeInTheDocument();
    expect(screen.getByText("You've signed out.")).toBeVisible();
    expect(queryClient.getQueryCache().getAll()).toHaveLength(0);
    expect(requests.some((r) => r.path.startsWith('/auth/v1/logout'))).toBe(true);
    expect(within(document.body).queryByRole('table')).not.toBeInTheDocument();
  });
});
