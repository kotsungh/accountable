import { screen, within } from '@testing-library/react';
import { aContactDetail, aDeal, anActivity } from '../../test/fixtures';
import { fakeServer, renderApp } from '../../test/render';

const followUp = anActivity({
  id: 1001,
  description: 'Send the pricing sheet',
  follow_up_date: '2026-12-20',
  follow_up_state: 'upcoming',
});
const onDeal = anActivity({
  id: 1002,
  kind: 'email',
  description: 'Sent the proposal',
  deal_id: 100,
  deal_name: 'Fleet tracking',
});
const statusChange = anActivity({
  id: 1003,
  kind: 'status_change',
  description: 'Status changed from Lead to Qualified',
  is_system: true,
  created_by_name: null,
});

function contactServer(extra = {}) {
  return fakeServer({
    'GET /api/contacts/10': { body: aContactDetail({ notes: 'Prefers calls' }) },
    'GET /api/contacts/10/timeline': { body: [followUp, onDeal, statusChange] },
    ...extra,
  });
}

const timeline = () => screen.findByRole('list', { name: 'Timeline' });

describe("a contact's page", () => {
  it('shows their details, deals and timeline', async () => {
    contactServer();
    renderApp('/contacts/10');
    expect(await screen.findByRole('heading', { name: 'Maria Lopez' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'maria@harbour.example' })).toBeInTheDocument();
    expect(screen.getByText('Prefers calls')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Harbour Logistics' })).toHaveAttribute(
      'href',
      '/organizations/1',
    );
    const entries = within(await timeline()).getAllByRole('listitem');
    expect(entries).toHaveLength(3);
    expect(entries[0]).toHaveTextContent('Follow-up');
    expect(entries[0]).toHaveTextContent('Upcoming');
    expect(within(entries[1]).getByRole('link', { name: 'Fleet tracking' })).toBeInTheDocument();
    expect(entries[2]).toHaveTextContent('Written by Accountable');
    expect(within(entries[2]).queryByRole('button')).not.toBeInTheDocument();
  });

  it('says who added them, and who added each timeline entry', async () => {
    contactServer();
    renderApp('/contacts/10');
    expect(await screen.findByText(/^Added by Alex Tester on /)).toBeInTheDocument();
    const entries = within(await timeline()).getAllByRole('listitem');
    expect(entries[0]).toHaveTextContent('Alex Tester');
    expect(entries[2]).toHaveTextContent('Sample data');
  });

  it("says when they have no deals, notes or organization, and the timeline's empty", async () => {
    fakeServer({
      'GET /api/contacts/10': {
        body: aContactDetail({
          deals: [],
          notes: null,
          email: null,
          phone: null,
          organization_id: null,
          organization_name: null,
        }),
      },
      'GET /api/contacts/10/timeline': { body: [] },
    });
    renderApp('/contacts/10');
    expect(await screen.findByText('No deals yet.')).toBeInTheDocument();
    expect(screen.getByText('No notes yet.')).toBeInTheDocument();
    expect(screen.getByText('No organization')).toBeInTheDocument();
    expect(await screen.findByText('Nothing logged yet.')).toBeInTheDocument();
  });

  it('logs an activity on the contact', async () => {
    const { requests } = contactServer({
      'POST /api/activities': { status: 201, body: anActivity({ id: 2000 }) },
    });
    const { user } = renderApp('/contacts/10');
    await timeline();
    await user.click(screen.getByLabelText('Meeting'));
    await user.type(screen.getByLabelText(/^Description/), 'Visited the depot');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Activity logged')).toBeInTheDocument();
    const sent = requests.find((r) => r.method === 'POST')?.body;
    expect(sent).toMatchObject({
      kind: 'meeting',
      description: 'Visited the depot',
      contact_id: 10,
      deal_id: null,
    });
    expect(screen.getByLabelText(/^Description/)).toHaveValue('');
  });

  it('asks for a description before logging', async () => {
    const { requests } = contactServer();
    const { user } = renderApp('/contacts/10');
    await timeline();
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Enter a description')).toBeInTheDocument();
    expect(requests.some((r) => r.method === 'POST')).toBe(false);
  });

  it('keeps what was typed when logging fails', async () => {
    contactServer({
      'POST /api/activities': { status: 422, body: { detail: 'Check the highlighted fields' } },
    });
    const { user } = renderApp('/contacts/10');
    await timeline();
    await user.type(screen.getByLabelText(/^Description/), 'Called back');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Check the highlighted fields')).toBeInTheDocument();
    expect(screen.getByLabelText(/^Description/)).toHaveValue('Called back');
  });

  it('marks a follow-up done', async () => {
    const { requests } = contactServer({
      'PATCH /api/activities/1001': { body: { ...followUp, follow_up_done: true } },
    });
    const { user } = renderApp('/contacts/10');
    await timeline();
    await user.click(screen.getByRole('button', { name: 'Mark done: Send the pricing sheet' }));
    expect(await screen.findByText('Follow-up marked done')).toBeInTheDocument();
    expect(requests.find((r) => r.method === 'PATCH')?.body).toEqual({ follow_up_done: true });
  });

  it('says so when marking a follow-up done fails', async () => {
    contactServer({
      'PATCH /api/activities/1001': { status: 404, body: { detail: 'That activity is gone' } },
    });
    const { user } = renderApp('/contacts/10');
    await timeline();
    await user.click(screen.getByRole('button', { name: 'Mark done: Send the pricing sheet' }));
    expect(await screen.findByText('That activity is gone')).toBeInTheDocument();
  });

  it('edits an activity', async () => {
    const { requests } = contactServer({
      'PATCH /api/activities/1002': { body: onDeal },
    });
    const { user } = renderApp('/contacts/10');
    await timeline();
    await user.click(screen.getByRole('button', { name: 'Edit activity: Sent the proposal' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit activity' });
    const description = within(dialog).getByLabelText(/^Description/);
    expect(description).toHaveValue('Sent the proposal');
    await user.clear(description);
    await user.type(description, 'Sent the revised proposal');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Activity saved')).toBeInTheDocument();
    expect(requests.find((r) => r.method === 'PATCH')?.body).toMatchObject({
      kind: 'email',
      description: 'Sent the revised proposal',
    });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('keeps the edit open with a message when saving fails', async () => {
    contactServer({
      'PATCH /api/activities/1002': { status: 500, body: { detail: 'Could not save' } },
    });
    const { user } = renderApp('/contacts/10');
    await timeline();
    await user.click(screen.getByRole('button', { name: 'Edit activity: Sent the proposal' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Could not save')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('deletes an activity once confirmed', async () => {
    contactServer({ 'DELETE /api/activities/1002': { status: 204 } });
    const { user } = renderApp('/contacts/10');
    await timeline();
    await user.click(screen.getByRole('button', { name: 'Delete activity: Sent the proposal' }));
    const dialog = await screen.findByRole('dialog', { name: 'Delete activity' });
    await within(dialog).findByText('Delete "Sent the proposal"?');
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));
    expect(await screen.findByText('Activity deleted')).toBeInTheDocument();
  });

  it('deletes the contact and goes back to the contacts', async () => {
    contactServer({
      'GET /api/contacts/10/delete-impact': {
        body: { name: 'Maria Lopez', activity_count: 3, deal_count: 1 },
      },
      'DELETE /api/contacts/10': { status: 204 },
      'GET /api/contacts': { body: [] },
    });
    const { user } = renderApp('/contacts/10');
    await screen.findByRole('heading', { name: 'Maria Lopez' });
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    const dialog = await screen.findByRole('dialog', { name: 'Delete contact' });
    await within(dialog).findByText(
      'Delete Maria Lopez? This also deletes the 3 activities logged on them. Their 1 deal stays, with no main contact.',
    );
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));
    expect(await screen.findByText('Contact deleted')).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Contacts' })).toBeInTheDocument();
  });

  it('stays on the page with a message when deleting fails', async () => {
    contactServer({
      'GET /api/contacts/10/delete-impact': {
        body: { name: 'Maria Lopez', activity_count: 0, deal_count: 0 },
      },
      'DELETE /api/contacts/10': { status: 500, body: { detail: 'Could not delete' } },
    });
    const { user } = renderApp('/contacts/10');
    await screen.findByRole('heading', { name: 'Maria Lopez' });
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    const dialog = await screen.findByRole('dialog');
    await within(dialog).findByText('Delete Maria Lopez?');
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));
    expect(await screen.findByText('Could not delete')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(await screen.findByRole('heading', { name: 'Maria Lopez' })).toBeInTheDocument();
  });

  it('edits the contact', async () => {
    const { requests } = contactServer({
      'GET /api/organizations': { body: [] },
      'PATCH /api/contacts/10': { body: aContactDetail({ deals: [aDeal()] }) },
    });
    const { user } = renderApp('/contacts/10');
    await screen.findByRole('heading', { name: 'Maria Lopez' });
    await user.click(screen.getByRole('button', { name: 'Edit' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit contact' });
    await user.selectOptions(within(dialog).getByLabelText('Status'), 'customer');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Contact saved')).toBeInTheDocument();
    expect(requests.find((r) => r.method === 'PATCH')?.body).toMatchObject({
      name: 'Maria Lopez',
      status: 'customer',
    });
  });

  it("says the contact doesn't exist for an unknown id", async () => {
    fakeServer({ 'GET /api/contacts/99': { status: 404, body: { detail: 'Not found' } } });
    renderApp('/contacts/99');
    expect(await screen.findByText(/doesn't exist/)).toBeInTheDocument();
  });

  it("says the contact doesn't exist for an address that isn't an id", async () => {
    fakeServer({});
    renderApp('/contacts/maria');
    expect(await screen.findByText(/doesn't exist/)).toBeInTheDocument();
  });
});
