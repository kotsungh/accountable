import { screen, within } from '@testing-library/react';
import { aContact, aDeal, anActivity, anOrganization } from '../../test/fixtures';
import { fakeServer, renderApp } from '../../test/render';

const stageChange = anActivity({
  id: 1004,
  kind: 'stage_change',
  description: 'Moved from Qualified to Proposal',
  to_value: 'proposal',
  is_system: true,
  deal_id: 100,
});

function dealServer(deal = aDeal(), extra = {}) {
  return fakeServer({
    'GET /api/deals/100': { body: deal },
    'GET /api/deals/100/timeline': { body: [stageChange] },
    ...extra,
  });
}

const stageBar = () => screen.findByRole('group', { name: 'Stage' });

describe("a deal's page", () => {
  it('shows the deal, its figures and its stage', async () => {
    dealServer();
    renderApp('/deals/100');
    expect(await screen.findByRole('heading', { name: 'Fleet tracking' })).toBeInTheDocument();
    expect(screen.getByText('$24,000')).toBeInTheDocument();
    expect(screen.getByText('Expected close date')).toBeInTheDocument();
    expect(within(await stageBar()).getByRole('button', { pressed: true })).toHaveAccessibleName(
      'Proposal, the current stage',
    );
    expect(await screen.findByText('Moved from Qualified to Proposal')).toBeInTheDocument();
  });

  it('says a deal from the sample data came with it', async () => {
    dealServer(aDeal({ created_by_name: null, created_at: '2027-01-12T12:00:00Z' }));
    renderApp('/deals/100');
    expect(
      await screen.findByText('Added with the sample data on Jan 12, 2027'),
    ).toBeInTheDocument();
  });

  it('shows a lost deal with its reason', async () => {
    dealServer(aDeal({ stage: 'lost', probability: 0, lost_reason: 'Chose a cheaper supplier' }));
    renderApp('/deals/100');
    expect(await screen.findByText('Chose a cheaper supplier')).toBeInTheDocument();
    expect(screen.getByText('Close date')).toBeInTheDocument();
  });

  it('moves the deal from the stage bar', async () => {
    const { requests } = dealServer(aDeal(), {
      'POST /api/deals/100/move': { body: aDeal({ stage: 'negotiation' }) },
    });
    const { user } = renderApp('/deals/100');
    await user.click(within(await stageBar()).getByRole('button', { name: 'Move to Negotiation' }));
    expect(await screen.findByText('Moved to Negotiation')).toBeInTheDocument();
    expect(requests.find((r) => r.method === 'POST')?.body).toEqual({
      stage: 'negotiation',
      index: null,
      lost_reason: null,
    });
  });

  it('asks why a deal was lost, and sends the reason with the move', async () => {
    const { requests } = dealServer(aDeal(), {
      'POST /api/deals/100/move': { body: aDeal({ stage: 'lost' }) },
    });
    const { user } = renderApp('/deals/100');
    await user.click(within(await stageBar()).getByRole('button', { name: 'Move to Lost' }));
    const dialog = await screen.findByRole('dialog', { name: 'Why was this deal lost?' });
    const reason = within(dialog).getByLabelText('Reason');
    expect(reason).toHaveFocus();
    await user.type(reason, 'Went with a competitor');
    await user.click(within(dialog).getByRole('button', { name: 'Save reason' }));
    expect(await screen.findByText('Moved to Lost')).toBeInTheDocument();
    expect(requests.filter((r) => r.method === 'POST')).toHaveLength(1);
    expect(requests.find((r) => r.method === 'POST')?.body).toMatchObject({
      stage: 'lost',
      lost_reason: 'Went with a competitor',
    });
  });

  it('moves to Lost with no reason when the reason is skipped', async () => {
    const { requests } = dealServer(aDeal(), {
      'POST /api/deals/100/move': { body: aDeal({ stage: 'lost' }) },
    });
    const { user } = renderApp('/deals/100');
    await user.click(within(await stageBar()).getByRole('button', { name: 'Move to Lost' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Skip' }));
    expect(requests.filter((r) => r.method === 'POST')).toHaveLength(1);
    expect(await screen.findByText('Moved to Lost')).toBeInTheDocument();
    expect(requests.find((r) => r.method === 'POST')?.body).toMatchObject({ lost_reason: null });
  });

  it('says why a move was refused', async () => {
    dealServer(aDeal(), {
      'POST /api/deals/100/move': { status: 409, body: { detail: 'That deal has changed' } },
    });
    const { user } = renderApp('/deals/100');
    await user.click(within(await stageBar()).getByRole('button', { name: 'Move to Won' }));
    expect(await screen.findByText('That deal has changed')).toBeInTheDocument();
  });

  it('logs an activity on the deal', async () => {
    const { requests } = dealServer(aDeal(), {
      'POST /api/activities': { status: 201, body: anActivity({ deal_id: 100 }) },
    });
    const { user } = renderApp('/deals/100');
    await stageBar();
    await user.type(screen.getByLabelText(/^Description/), 'Agreed the scope');
    await user.type(screen.getByLabelText('Follow-up date (optional)'), '2027-01-05');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Activity logged')).toBeInTheDocument();
    expect(requests.find((r) => r.method === 'POST')?.body).toMatchObject({
      description: 'Agreed the scope',
      follow_up_date: '2027-01-05',
      deal_id: 100,
      contact_id: null,
    });
  });

  it('edits the deal', async () => {
    const { requests } = dealServer(aDeal(), {
      'GET /api/organizations': { body: [anOrganization()] },
      'GET /api/contacts': { body: [aContact()] },
      'PATCH /api/deals/100': { body: aDeal({ value_cents: 3_000_000 }) },
    });
    const { user } = renderApp('/deals/100');
    await screen.findByRole('heading', { name: 'Fleet tracking' });
    await user.click(screen.getByRole('button', { name: 'Edit' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit deal' });
    const value = await within(dialog).findByLabelText(/^Value in US dollars/);
    await user.clear(value);
    await user.type(value, '30000');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Deal saved')).toBeInTheDocument();
    expect(requests.find((r) => r.method === 'PATCH')?.body).toMatchObject({
      value_cents: 3_000_000,
      stage: 'proposal',
    });
  });

  it('deletes the deal and goes back to the deals', async () => {
    dealServer(aDeal(), {
      'GET /api/deals/100/delete-impact': { body: { name: 'Fleet tracking', activity_count: 4 } },
      'DELETE /api/deals/100': { status: 204 },
      'GET /api/deals': { body: [] },
    });
    const { user } = renderApp('/deals/100');
    await screen.findByRole('heading', { name: 'Fleet tracking' });
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    const dialog = await screen.findByRole('dialog', { name: 'Delete deal' });
    await within(dialog).findByText(
      'Delete Fleet tracking? This also deletes its 4 activities, including its changes of stage.',
    );
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));
    expect(await screen.findByText('Deal deleted')).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Deals' })).toBeInTheDocument();
  });

  it('keeps the deal when deleting fails', async () => {
    dealServer(aDeal(), {
      'GET /api/deals/100/delete-impact': { body: { name: 'Fleet tracking', activity_count: 0 } },
      'DELETE /api/deals/100': { status: 500, body: { detail: 'Could not delete' } },
    });
    const { user } = renderApp('/deals/100');
    await screen.findByRole('heading', { name: 'Fleet tracking' });
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    const dialog = await screen.findByRole('dialog');
    await within(dialog).findByText('Delete Fleet tracking?');
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));
    expect(await screen.findByText('Could not delete')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(await screen.findByRole('heading', { name: 'Fleet tracking' })).toBeInTheDocument();
  });

  it("says the deal doesn't exist for an unknown id", async () => {
    fakeServer({ 'GET /api/deals/7': { status: 404, body: { detail: 'Not found' } } });
    renderApp('/deals/7');
    expect(await screen.findByText(/This deal doesn't exist/)).toBeInTheDocument();
  });
});
