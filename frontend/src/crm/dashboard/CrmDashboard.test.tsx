import { screen, within } from '@testing-library/react';
import { aDashboard, anActivity } from '../../test/fixtures';
import { fakeServer, renderApp } from '../../test/render';

const overdue = anActivity({
  id: 1,
  description: 'Chase the signed order',
  follow_up_date: '2026-12-14',
  follow_up_state: 'overdue',
  deal_id: 100,
  deal_name: 'Fleet tracking',
  contact_id: null,
});
const upcoming = anActivity({
  id: 2,
  kind: 'email',
  description: 'Send the case study',
  follow_up_date: '2026-12-18',
  follow_up_state: 'upcoming',
  organization_name: null,
});
const recent = anActivity({ id: 3, description: 'Demo went well' });

function dashboardServer(dashboard = aDashboard(), extra = {}) {
  return fakeServer({ 'GET /api/dashboard': { body: dashboard }, ...extra });
}

describe('the dashboard', () => {
  it('shows the headline figures', async () => {
    dashboardServer();
    renderApp('/');
    const headline = await screen.findByRole('region', { name: 'Headline figures' });
    expect(headline).toHaveTextContent('Open pipeline');
    expect(headline).toHaveTextContent('$480,000');
    expect(headline).toHaveTextContent('Won this month');
    expect(headline).toHaveTextContent('60%');
    expect(document.title).toContain('Dashboard');
  });

  it('describes each chart in words for screen readers', async () => {
    dashboardServer();
    renderApp('/');
    expect(
      await screen.findByText(/^Revenue won, last 12 months: \$480,000 in all, highest in/),
    ).toBeInTheDocument();
    expect(screen.getByText(/Deals won and lost, last 12 months/)).toBeInTheDocument();
    expect(screen.getByLabelText(/^Open value by stage: New/)).toBeInTheDocument();
  });

  it('says so when nothing has been won or closed yet', async () => {
    dashboardServer(
      aDashboard({
        win_rate: { won: 0, closed: 0, percent: null },
        months: aDashboard().months.map((m) => ({
          ...m,
          won_count: 0,
          won_value_cents: 0,
          lost_count: 0,
        })),
      }),
    );
    renderApp('/');
    expect(await screen.findByText('None yet')).toBeInTheDocument();
    expect(screen.getByText('Revenue won, last 12 months: no deals won.')).toBeInTheDocument();
  });

  it('lists the open pipeline by stage and the sales funnel', async () => {
    dashboardServer();
    renderApp('/');
    const byStage = await screen.findByRole('table');
    const rows = within(byStage).getAllByRole('row');
    expect(rows[1]).toHaveTextContent('New');
    expect(rows[1]).toHaveTextContent('$120,000');
    expect(screen.getByText('20 deals')).toBeInTheDocument();
    expect(screen.getAllByText(/of the value that started at New/)).toHaveLength(5);
  });

  it('lists overdue follow-ups, then those due soon, with their records', async () => {
    dashboardServer(aDashboard({ follow_ups: [overdue, upcoming] }));
    renderApp('/');
    expect(await screen.findByText('1 overdue, 1 due in the next 7 days')).toBeInTheDocument();
    const overdueList = screen.getByRole('region', { name: /Overdue/ });
    expect(within(overdueList).getByRole('link', { name: 'Fleet tracking' })).toHaveAttribute(
      'href',
      '/deals/100',
    );
    const upcomingList = screen.getByRole('region', { name: /Upcoming|Due/ });
    expect(within(upcomingList).getByRole('link', { name: 'Maria Lopez' })).toBeInTheDocument();
    expect(upcomingList).toHaveTextContent('no organization');
  });

  it('marks a follow-up done', async () => {
    const { requests } = dashboardServer(aDashboard({ follow_ups: [overdue] }), {
      'PATCH /api/activities/1': { body: { ...overdue, follow_up_done: true } },
    });
    const { user } = renderApp('/');
    await user.click(
      await screen.findByRole('checkbox', { name: 'Mark done: Chase the signed order' }),
    );
    expect(await screen.findByText('Follow-up marked done')).toBeInTheDocument();
    expect(requests.find((r) => r.method === 'PATCH')?.body).toEqual({ follow_up_done: true });
  });

  it('says so when marking a follow-up done fails', async () => {
    dashboardServer(aDashboard({ follow_ups: [overdue] }), {
      'PATCH /api/activities/1': { status: 500, body: { detail: 'Could not save' } },
    });
    const { user } = renderApp('/');
    await user.click(await screen.findByRole('checkbox', { name: /Mark done/ }));
    expect(await screen.findByText('Could not save')).toBeInTheDocument();
  });

  it('says when there are no follow-ups or activity', async () => {
    dashboardServer();
    renderApp('/');
    expect(await screen.findByText('No follow-ups due this week.')).toBeInTheDocument();
    expect(screen.getByText('Nothing has happened yet.')).toBeInTheDocument();
  });

  it('shows the latest activity', async () => {
    dashboardServer(aDashboard({ recent: [recent] }));
    renderApp('/');
    const list = await screen.findByRole('list', { name: 'Recent activity' });
    expect(list).toHaveTextContent('Demo went well');
  });

  it('names who added each recent entry, or "Sample data"', async () => {
    const fromSample = anActivity({ id: 4, description: 'First call', created_by_name: null });
    dashboardServer(aDashboard({ recent: [recent, fromSample] }));
    renderApp('/');
    const list = await screen.findByRole('list', { name: 'Recent activity' });
    const [mine, sample] = within(list).getAllByRole('listitem');
    expect(mine).toHaveTextContent('Alex Tester,');
    expect(sample).toHaveTextContent('Sample data,');
  });

  it('adds a deal from the heading', async () => {
    dashboardServer(aDashboard(), {
      'GET /api/organizations': { body: [] },
      'GET /api/contacts': { body: [] },
    });
    const { user } = renderApp('/');
    await screen.findByRole('region', { name: 'Headline figures' });
    await user.click(screen.getByRole('button', { name: 'New deal' }));
    expect(await screen.findByRole('dialog', { name: 'New deal' })).toBeInTheDocument();
  });
});
