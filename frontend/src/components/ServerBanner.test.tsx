import { screen, waitFor } from '@testing-library/react';
import { serverStatus } from '../api/client';
import { fakeServer, renderApp } from '../test/render';
import { testMe } from '../test/session';

afterEach(async () => {
  fakeServer({ 'GET /api/health': { body: { status: 'ok' } } });
  await serverStatus.check();
});

const unreachable = /Can't reach Accountable's server/;

describe('the server banner', () => {
  it("shows when the server can't be reached, and goes once it's back", async () => {
    let up = false;
    fakeServer({
      'GET /api/organizations': () => (up ? { body: [] } : { status: 502 }),
      'GET /api/health': () => (up ? { body: { status: 'ok' } } : { status: 502 }),
      'GET /api/me': () => (up ? { body: testMe } : { status: 502 }),
    });
    const { user } = renderApp('/organizations');
    // The banner across the top, and the table's own message.
    await waitFor(() => expect(screen.getAllByRole('alert')).toHaveLength(2));
    expect(screen.getAllByRole('alert')[0]).toHaveTextContent(unreachable);
    await user.click(screen.getAllByRole('button', { name: 'Try again' })[0]);
    expect(screen.getAllByRole('alert')[0]).toHaveTextContent(unreachable);
    up = true;
    await user.click(screen.getAllByRole('button', { name: 'Try again' })[0]);
    expect(await screen.findByText('No organizations yet.')).toBeInTheDocument();
    expect(screen.queryAllByRole('alert')).toHaveLength(0);
  });
});
