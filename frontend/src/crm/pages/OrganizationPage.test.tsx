import { screen, within } from '@testing-library/react';
import { aContact, aDeal, anOrganization, anOrganizationDetail } from '../../test/fixtures';
import { fakeServer, renderApp } from '../../test/render';

function organizationServer(extra = {}) {
  return fakeServer({
    'GET /api/organizations/1': {
      body: anOrganizationDetail({ notes: 'Pays on 30-day terms' }),
    },
    'GET /api/organizations': { body: [anOrganization()] },
    'GET /api/organizations/industries': { body: ['Logistics'] },
    'GET /api/contacts': { body: [aContact()] },
    ...extra,
  });
}

const heading = () => screen.findByRole('heading', { name: 'Harbour Logistics' });

describe("an organization's page", () => {
  it('shows its notes, figures, contacts and deals', async () => {
    organizationServer();
    renderApp('/organizations/1');
    await heading();
    expect(screen.getByText('Pays on 30-day terms')).toBeInTheDocument();
    expect(screen.getByText('Logistics')).toBeInTheDocument();
    const contacts = screen.getByRole('table', { name: 'Contacts at Harbour Logistics' });
    expect(within(contacts).getByRole('link', { name: 'Maria Lopez' })).toHaveAttribute(
      'href',
      '/contacts/10',
    );
    expect(within(contacts).getByText('Qualified')).toBeInTheDocument();
    const deals = screen.getByRole('table', { name: 'Deals with Harbour Logistics' });
    expect(within(deals).getByRole('link', { name: 'Fleet tracking' })).toBeInTheDocument();
    expect(within(deals).queryByRole('columnheader', { name: 'Organization' })).toBeNull();
  });

  it('says who added it and who last changed it', async () => {
    fakeServer({
      'GET /api/organizations/1': {
        body: anOrganizationDetail({
          created_at: '2027-01-12T12:00:00Z',
          created_by_name: 'Alex Tester',
          updated_at: '2025-12-14T12:00:00Z',
          updated_by_name: 'Sam Tester',
        }),
      },
    });
    renderApp('/organizations/1');
    await heading();
    expect(
      screen.getByText(
        'Added by Alex Tester on Jan 12, 2027. Last changed by Sam Tester on Dec 14, 2025',
      ),
    ).toBeInTheDocument();
  });

  it('says when it has no notes, contacts or deals', async () => {
    fakeServer({
      'GET /api/organizations/1': {
        body: anOrganizationDetail({ contacts: [], deals: [], website: null, industry: null }),
      },
    });
    renderApp('/organizations/1');
    expect(await screen.findByText('No notes yet.')).toBeInTheDocument();
    expect(screen.getByText('No contacts yet.')).toBeInTheDocument();
    expect(screen.getByText('No deals yet.')).toBeInTheDocument();
  });

  it('adds a contact at the organization', async () => {
    const { requests } = organizationServer({
      'POST /api/contacts': { status: 201, body: { ...aContact({ id: 12 }), deals: [] } },
    });
    const { user } = renderApp('/organizations/1');
    await heading();
    await user.click(screen.getByRole('button', { name: 'Add contact' }));
    const dialog = await screen.findByRole('dialog', { name: 'New contact' });
    await user.type(within(dialog).getByLabelText(/^Name/), 'Ada Moss');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Contact saved')).toBeInTheDocument();
    expect(requests.find((r) => r.method === 'POST')?.body).toMatchObject({
      name: 'Ada Moss',
      organization_id: 1,
      status: 'lead',
    });
  });

  it('adds a deal with the organization already chosen', async () => {
    const { requests } = organizationServer({
      'POST /api/deals': { status: 201, body: aDeal({ id: 102 }) },
    });
    const { user } = renderApp('/organizations/1');
    await heading();
    await user.click(screen.getByRole('button', { name: 'Add deal' }));
    const dialog = await screen.findByRole('dialog', { name: 'New deal' });
    await user.type(await within(dialog).findByLabelText(/^Name/), 'Depot scanners');
    await user.type(within(dialog).getByLabelText(/^Value in US dollars/), '5000');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Deal saved')).toBeInTheDocument();
    expect(requests.find((r) => r.method === 'POST')?.body).toMatchObject({
      organization_id: 1,
      value_cents: 500_000,
    });
  });

  it('edits a contact and a deal from their rows', async () => {
    const { requests } = organizationServer({
      'PATCH /api/contacts/10': { body: { ...aContact(), deals: [] } },
      'PATCH /api/deals/100': { body: aDeal() },
    });
    const { user } = renderApp('/organizations/1');
    await heading();
    await user.click(screen.getByRole('button', { name: 'Edit Maria Lopez' }));
    let dialog = await screen.findByRole('dialog', { name: 'Edit contact' });
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    await screen.findByText('Contact saved');
    await user.click(screen.getByRole('button', { name: 'Edit Fleet tracking' }));
    dialog = await screen.findByRole('dialog', { name: 'Edit deal' });
    await within(dialog).findByLabelText(/^Name/);
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    await screen.findByText('Deal saved');
    expect(requests.filter((r) => r.method === 'PATCH').map((r) => r.path)).toEqual([
      '/api/contacts/10',
      '/api/deals/100',
    ]);
  });

  it('deletes a contact and a deal from their rows', async () => {
    const { requests } = organizationServer({
      'GET /api/contacts/10/delete-impact': {
        body: { name: 'Maria Lopez', activity_count: 0, deal_count: 0 },
      },
      'DELETE /api/contacts/10': { status: 204 },
      'GET /api/deals/100/delete-impact': { body: { name: 'Fleet tracking', activity_count: 0 } },
      'DELETE /api/deals/100': { status: 204 },
    });
    const { user } = renderApp('/organizations/1');
    await heading();
    await user.click(screen.getByRole('button', { name: 'Delete Maria Lopez' }));
    let dialog = await screen.findByRole('dialog', { name: 'Delete contact' });
    await within(dialog).findByText('Delete Maria Lopez?');
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));
    await screen.findByText('Contact deleted');
    await user.click(screen.getByRole('button', { name: 'Delete Fleet tracking' }));
    dialog = await screen.findByRole('dialog', { name: 'Delete deal' });
    await within(dialog).findByText('Delete Fleet tracking?');
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));
    await screen.findByText('Deal deleted');
    expect(requests.filter((r) => r.method === 'DELETE').map((r) => r.path)).toEqual([
      '/api/contacts/10',
      '/api/deals/100',
    ]);
  });

  it('edits the organization', async () => {
    const { requests } = organizationServer({
      'PATCH /api/organizations/1': { body: anOrganizationDetail() },
    });
    const { user } = renderApp('/organizations/1');
    await heading();
    await user.click(screen.getByRole('button', { name: 'Edit' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit organization' });
    await user.clear(within(dialog).getByLabelText('Website'));
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Organization saved')).toBeInTheDocument();
    expect(requests.find((r) => r.method === 'PATCH')?.body).toMatchObject({ website: null });
  });

  it('deletes the organization and goes back to the list', async () => {
    organizationServer({
      'GET /api/organizations/1/delete-impact': {
        body: { name: 'Harbour Logistics', deal_count: 1, activity_count: 0, contact_count: 0 },
      },
      'DELETE /api/organizations/1': { status: 204 },
    });
    const { user } = renderApp('/organizations/1');
    await heading();
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    const dialog = await screen.findByRole('dialog', { name: 'Delete organization' });
    await within(dialog).findByText('Delete Harbour Logistics? This also deletes its 1 deal.');
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));
    expect(await screen.findByText('Organization deleted')).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Organizations' })).toBeInTheDocument();
  });

  it('stays when deleting the organization fails', async () => {
    organizationServer({
      'GET /api/organizations/1/delete-impact': {
        body: { name: 'Harbour Logistics', deal_count: 0, activity_count: 0, contact_count: 0 },
      },
      'DELETE /api/organizations/1': { status: 500, body: { detail: 'Could not delete' } },
    });
    const { user } = renderApp('/organizations/1');
    await heading();
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    const dialog = await screen.findByRole('dialog');
    await within(dialog).findByText('Delete Harbour Logistics?');
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));
    expect(await screen.findByText('Could not delete')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(await heading()).toBeInTheDocument();
  });

  it("says the organization doesn't exist for an address that isn't an id", async () => {
    fakeServer({});
    renderApp('/organizations/abc');
    expect(await screen.findByText(/This organization doesn't exist/)).toBeInTheDocument();
  });
});
