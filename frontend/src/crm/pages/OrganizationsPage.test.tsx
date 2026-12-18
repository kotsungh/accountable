import { screen, within } from '@testing-library/react';
import { anOrganization } from '../../test/fixtures';
import { fakeServer, renderApp } from '../../test/render';

const harbour = anOrganization();
const kestrel = anOrganization({
  id: 2,
  name: 'Kestrel Pharmacies',
  industry: 'Healthcare',
  website: null,
  contact_count: 3,
  open_deal_count: 0,
  open_value_cents: 0,
});

function organizationsServer(extra = {}) {
  return fakeServer({
    'GET /api/organizations': { body: [harbour, kestrel] },
    'GET /api/organizations/industries': { body: ['Healthcare', 'Logistics'] },
    ...extra,
  });
}

const table = () => screen.findByRole('table', { name: 'Organizations' });

describe('the organizations page', () => {
  it('lists every organization with its figures and a link to its page', async () => {
    organizationsServer();
    renderApp('/organizations');
    const rows = within(await table()).getAllByRole('row');
    expect(rows).toHaveLength(3);
    expect(rows[1]).toHaveTextContent('Harbour Logistics');
    expect(rows[1]).toHaveTextContent('$24,000');
    expect(within(rows[1]).getByRole('link', { name: 'harbour.example' })).toHaveAttribute(
      'href',
      'https://harbour.example',
    );
    expect(within(rows[2]).getByRole('link', { name: 'Kestrel Pharmacies' })).toHaveAttribute(
      'href',
      '/organizations/2',
    );
    expect(document.title).toContain('Organizations');
  });

  it('searches by name, industry and website', async () => {
    organizationsServer();
    const { user } = renderApp('/organizations');
    await table();
    await user.type(screen.getByLabelText('Search organizations'), 'health');
    const rows = within(await table()).getAllByRole('row');
    expect(rows).toHaveLength(2);
    expect(rows[1]).toHaveTextContent('Kestrel Pharmacies');
  });

  it('adds an organization, sending only what was entered', async () => {
    const { requests } = organizationsServer({
      'POST /api/organizations': { status: 201, body: { ...harbour, id: 3, name: 'Osprey' } },
    });
    const { user } = renderApp('/organizations');
    await table();
    await user.click(screen.getByRole('button', { name: 'New organization' }));
    const dialog = await screen.findByRole('dialog', { name: 'New organization' });
    expect(within(dialog).getByLabelText(/^Name/)).toHaveFocus();
    await user.type(within(dialog).getByLabelText(/^Name/), '  Osprey  ');
    await user.type(within(dialog).getByLabelText('Industry'), 'Retail');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Organization saved')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(requests.find((r) => r.method === 'POST')?.body).toEqual({
      name: 'Osprey',
      website: null,
      industry: 'Retail',
      notes: null,
    });
  });

  it('asks for a name before saving', async () => {
    const { requests } = organizationsServer();
    const { user } = renderApp('/organizations');
    await table();
    await user.click(screen.getByRole('button', { name: 'New organization' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Enter a name');
    expect(requests.some((r) => r.method === 'POST')).toBe(false);
  });

  it("shows the server's message under the field it belongs to", async () => {
    organizationsServer({
      'PATCH /api/organizations/1': {
        status: 422,
        body: { detail: 'Check the highlighted fields', errors: { name: 'Name taken' } },
      },
    });
    const { user } = renderApp('/organizations');
    await table();
    await user.click(screen.getByRole('button', { name: 'Edit Harbour Logistics' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit organization' });
    expect(within(dialog).getByLabelText('Website')).toHaveValue('harbour.example');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Name taken');
  });

  it('says what else a delete removes, and deletes once confirmed', async () => {
    const { requests } = organizationsServer({
      'GET /api/organizations/1/delete-impact': {
        body: { name: 'Harbour Logistics', deal_count: 2, activity_count: 5, contact_count: 1 },
      },
      'DELETE /api/organizations/1': { status: 204 },
    });
    const { user } = renderApp('/organizations');
    await table();
    await user.click(screen.getByRole('button', { name: 'Delete Harbour Logistics' }));
    const dialog = await screen.findByRole('dialog', { name: 'Delete organization' });
    expect(
      await within(dialog).findByText(
        'Delete Harbour Logistics? This also deletes its 2 deals and their 5 activities. Its 1 contact stays, with no organization.',
      ),
    ).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));
    expect(await screen.findByText('Organization deleted')).toBeInTheDocument();
    expect(requests.some((r) => r.method === 'DELETE')).toBe(true);
  });

  it('closes the delete dialog with a message if the counts cannot be loaded', async () => {
    organizationsServer({
      'GET /api/organizations/1/delete-impact': { status: 404, body: { detail: 'Not found' } },
    });
    const { user } = renderApp('/organizations');
    await table();
    await user.click(screen.getByRole('button', { name: 'Delete Harbour Logistics' }));
    expect(await screen.findByText('Not found')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('keeps the delete dialog open with a message if the delete fails', async () => {
    organizationsServer({
      'GET /api/organizations/1/delete-impact': {
        body: { name: 'Harbour Logistics', deal_count: 0, activity_count: 0, contact_count: 0 },
      },
      'DELETE /api/organizations/1': { status: 409, body: { detail: 'Try again later' } },
    });
    const { user } = renderApp('/organizations');
    await table();
    await user.click(screen.getByRole('button', { name: 'Delete Harbour Logistics' }));
    const dialog = await screen.findByRole('dialog');
    await within(dialog).findByText('Delete Harbour Logistics?');
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));
    expect(await screen.findByText('Try again later')).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('offers to try again when the list cannot be loaded', async () => {
    let calls = 0;
    fakeServer({
      'GET /api/organizations': () =>
        ++calls === 1 ? { status: 500, body: { detail: 'Database is busy' } } : { body: [] },
    });
    const { user } = renderApp('/organizations');
    expect(await screen.findByRole('alert')).toHaveTextContent('Database is busy');
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('No organizations yet.')).toBeInTheDocument();
  });
});
