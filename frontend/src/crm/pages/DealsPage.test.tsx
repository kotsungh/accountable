import { screen, within } from '@testing-library/react';
import { aContact, aDeal, anOrganization } from '../../test/fixtures';
import { fakeServer, renderApp } from '../../test/render';

const fleet = aDeal();
const lateRenewal = aDeal({
  id: 101,
  name: 'Support renewal',
  stage: 'negotiation',
  probability: 75,
  is_late: true,
  contact_id: null,
  contact_name: null,
});

function dealsServer(extra = {}) {
  return fakeServer({
    'GET /api/deals': { body: [fleet, lateRenewal] },
    'GET /api/organizations': {
      body: [anOrganization(), anOrganization({ id: 2, name: 'Kestrel Pharmacies' })],
    },
    'GET /api/contacts': {
      body: [
        aContact(),
        aContact({ id: 11, name: 'Aisha Karim', organization_id: 2, job_title: 'COO' }),
      ],
    },
    ...extra,
  });
}

const table = () => screen.findByRole('table', { name: 'Deals' });

describe('the deals page', () => {
  it('lists every deal with its stage, figures and links', async () => {
    dealsServer();
    renderApp('/deals');
    const rows = within(await table()).getAllByRole('row');
    expect(rows).toHaveLength(3);
    const fleetRow = rows.find((row) => row.textContent?.includes('Fleet tracking'))!;
    expect(fleetRow).toHaveTextContent('Proposal');
    expect(fleetRow).toHaveTextContent('50%');
    expect(within(fleetRow).getByRole('link', { name: 'Maria Lopez' })).toHaveAttribute(
      'href',
      '/contacts/10',
    );
    const renewalRow = rows.find((row) => row.textContent?.includes('Support renewal'))!;
    expect(renewalRow).toHaveTextContent('Late');
    expect(renewalRow).toHaveTextContent('None');
  });

  it('adds a deal, with the contacts at its organization listed first', async () => {
    const { requests } = dealsServer({
      'POST /api/deals': { status: 201, body: aDeal({ id: 102 }) },
    });
    const { user } = renderApp('/deals');
    await table();
    await user.click(screen.getByRole('button', { name: 'New deal' }));
    const dialog = await screen.findByRole('dialog', { name: 'New deal' });
    const name = await within(dialog).findByLabelText(/^Name/);
    expect(name).toHaveFocus();
    await user.type(name, 'Pharmacy licences');
    await user.click(within(dialog).getByLabelText(/^Organization/));
    await user.click(await screen.findByRole('option', { name: /Kestrel Pharmacies/ }));
    await user.click(within(dialog).getByLabelText('Main contact'));
    const atKestrel = await screen.findByRole('group', { name: 'At Kestrel Pharmacies' });
    expect(within(atKestrel).getByRole('option', { name: /Aisha Karim/ })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Other contacts' })).toHaveTextContent('Maria Lopez');
    await user.click(within(atKestrel).getByRole('option', { name: /Aisha Karim/ }));
    await user.type(within(dialog).getByLabelText(/^Value in US dollars/), '18000');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Deal saved')).toBeInTheDocument();
    expect(requests.find((r) => r.method === 'POST')?.body).toMatchObject({
      name: 'Pharmacy licences',
      organization_id: 2,
      contact_id: 11,
      stage: 'new',
      value_cents: 1_800_000,
      probability: 10,
    });
  });

  it('asks for an organization and a value before saving', async () => {
    const { requests } = dealsServer();
    const { user } = renderApp('/deals');
    await table();
    await user.click(screen.getByRole('button', { name: 'New deal' }));
    const dialog = await screen.findByRole('dialog');
    await user.type(await within(dialog).findByLabelText(/^Name/), 'Pilot');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    const alerts = await within(dialog).findAllByRole('alert');
    expect(alerts.map((alert) => alert.textContent)).toEqual([
      'Choose an organization',
      'Enter a value in US dollars',
    ]);
    expect(requests.some((r) => r.method === 'POST')).toBe(false);
  });

  it('says why a save was refused when no field shows the error', async () => {
    dealsServer({
      'PATCH /api/deals/100': { status: 500, body: { detail: 'Could not save the deal' } },
    });
    const { user } = renderApp('/deals');
    await table();
    await user.click(screen.getByRole('button', { name: 'Edit Fleet tracking' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit deal' });
    await within(dialog).findByLabelText(/^Name/);
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Could not save the deal')).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('deletes a deal once confirmed', async () => {
    const { requests } = dealsServer({
      'GET /api/deals/101/delete-impact': {
        body: { name: 'Support renewal', activity_count: 1 },
      },
      'DELETE /api/deals/101': { status: 204 },
    });
    const { user } = renderApp('/deals');
    await table();
    await user.click(screen.getByRole('button', { name: 'Delete Support renewal' }));
    const dialog = await screen.findByRole('dialog', { name: 'Delete deal' });
    await within(dialog).findByText(
      'Delete Support renewal? This also deletes its 1 activity, including its changes of stage.',
    );
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));
    expect(await screen.findByText('Deal deleted')).toBeInTheDocument();
    expect(requests.some((r) => r.method === 'DELETE' && r.path === '/api/deals/101')).toBe(true);
  });
});
