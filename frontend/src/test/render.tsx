import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { App } from '../App';
import { signInConfig, testMe } from './session';

type Method = 'GET' | 'POST' | 'PATCH' | 'DELETE';

/** A fake server answer: the status and the JSON body. */
export type FakeReply = { status?: number; body?: unknown };

/**
 * What the fake server answers, by "METHOD /api/path", such as "GET /api/deals", or for
 * Supabase by its full address, such as "POST https://….supabase.example/auth/v1/token".
 */
export type FakeRoutes = Record<
  string,
  FakeReply | ((request: { body: unknown; url: URL; headers: Headers }) => FakeReply)
>;

export type FakeRequest = { method: Method; path: string; body: unknown; headers: Headers };

/** Every test's sign-in settings and signed-in person. Not counted among the requests a test checks. */
const plumbing: FakeRoutes = {
  'GET /api/sign-in-config': { body: signInConfig },
  'GET /api/me': { body: testMe },
};

function routeKey(method: string, url: URL): string {
  const address = url.hostname === 'localhost' ? url.pathname : url.origin + url.pathname;
  return `${method} ${address}`;
}

function readBody(body: RequestInit['body']): unknown {
  if (!body) return undefined;
  try {
    return JSON.parse(String(body));
  } catch {
    return String(body);
  }
}

/**
 * Stands in for the backend and for Supabase, at the network boundary: each request is answered
 * from `routes` by its method and address. A request with no answer fails the test, so none goes
 * unnoticed. Returns the requests made, to check what was sent.
 */
export function fakeServer(routes: FakeRoutes) {
  const requests: FakeRequest[] = [];
  const all = { ...plumbing, ...routes };
  const fetchStub = vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = new URL(String(input), 'http://localhost');
    const method = (init.method ?? 'GET') as Method;
    const body = readBody(init.body);
    const headers = new Headers(init.headers);
    const key = routeKey(method, url);
    if (!(key in plumbing) || key in routes)
      requests.push({ method, path: url.pathname + url.search, body, headers });
    const route = all[key];
    if (!route) throw new Error(`No fake answer for ${key}`);
    const reply = typeof route === 'function' ? route({ body, url, headers }) : route;
    const json = reply.body === undefined ? null : JSON.stringify(reply.body);
    return new Response(json, { status: reply.status ?? 200 });
  });
  vi.stubGlobal('fetch', fetchStub);
  return { requests };
}

/**
 * Renders a page or component as the app does: with a fresh query cache and a router at
 * `route`. `path` is the route pattern, such as "/deals/:id", for pages that read the address.
 */
export function renderWithApp(
  ui: ReactElement,
  { route = '/', path = '*' }: { route?: string; path?: string } = {},
) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const user = userEvent.setup();
  const result = render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[route]}>
        <Routes>
          <Route path={path} element={ui} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { ...result, user, queryClient };
}

/** Renders the whole app at `route`, as a person arriving at that address would see it. */
export function renderApp(route: string) {
  return renderWithApp(<App />, { route });
}
