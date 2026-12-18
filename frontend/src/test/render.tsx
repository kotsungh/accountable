import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { App } from '../App';

type Method = 'GET' | 'POST' | 'PATCH' | 'DELETE';

/** A fake server answer: the status and the JSON body. */
export type FakeReply = { status?: number; body?: unknown };

/** What the fake server answers, by "METHOD /api/path", such as "GET /api/deals". */
export type FakeRoutes = Record<
  string,
  FakeReply | ((request: { body: unknown; url: URL }) => FakeReply)
>;

/**
 * Stands in for the backend, at the network boundary: each request is answered from `routes`
 * by its method and path. A request with no answer fails the test, so none goes unnoticed.
 * Returns the requests made, to check what was sent.
 */
export function fakeServer(routes: FakeRoutes) {
  const requests: { method: Method; path: string; body: unknown }[] = [];
  const fetchStub = vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = new URL(String(input), 'http://localhost');
    const method = (init.method ?? 'GET') as Method;
    const body = init.body ? JSON.parse(String(init.body)) : undefined;
    requests.push({ method, path: url.pathname + url.search, body });
    const route = routes[`${method} ${url.pathname}`];
    if (!route) throw new Error(`No fake answer for ${method} ${url.pathname}`);
    const reply = typeof route === 'function' ? route({ body, url }) : route;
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
