import { screen, within } from '@testing-library/react';
import { aContact, anOrganization } from '../../test/fixtures';
import { fakeServer, renderApp } from '../../test/render';

const maria = aContact();
const aisha = aContact({
  id: 11,
  name: 'Aisha Karim',
  status: 'lead',
  organization_id: null,
  organization_name: null,
  email: null,
});
const tom = aContact({ id: 12, name: 'Tom Reyes', status: 'customer' });

function contactsServer(extra = {}) {
  return fakeServer({
    'GET /api/contacts': { body: [maria, aisha, tom] },
    'GET /api/organizations': { body: [anOrganization()] },
    ...extra,
  });
}

const rowNames = async (name = 'Contacts') =>
  within(await screen.findByRole('table', { name }))
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[0].textContent);

describe('the contacts page', () => {
  it('lists every contact, with a count for each status', async () => {
    contactsServer();
    renderApp('/contacts');
    expect(await rowNames()).toEqual(['Aisha Karim', 'Maria Lopez', 'Tom Reyes']);
    const filter = screen.getByRole('navigation', { name: 'Filter by status' });
    expect(within(filter).getByRole('link', { name: /All/ })).toHaveTextContent('3');
    expect(within(filter).getByRole('link', { name: /Leads/ })).toHaveTextContent('1');
  });

  it('filters by status, kept in the address', async () => {
    contactsServer();
    const { user } = renderApp('/contacts');
    await rowNames();
    const filter = screen.getByRole('navigation', { name: 'Filter by status' });
    await user.click(within(filter).getByRole('link', { name: /Customers/ }));
    expect(await rowNames('Contacts: customers')).toEqual(['Tom Reyes']);
    const shownFilter = screen.getByRole('navigation', { name: 'Filter by status' });
    expect(within(shownFilter).getByRole('link', { name: /Customers/ })).toHaveAttribute(
      'aria-current',
      'true',
    );
  });

  it('shows all contacts for a status it does not know', async () => {
    contactsServer();
    renderApp('/contacts?status=vip');
    expect(await rowNames()).toHaveLength(3);
  });

  it('starts a new contact with the status being shown', async () => {
    const { requests } = contactsServer({
      'POST /api/contacts': { status: 201, body: { ...maria, id: 13, deals: [] } },
    });
    const { user } = renderApp('/contacts?status=qualified');
    await rowNames('Contacts: qualified');
    await user.click(screen.getByRole('button', { name: 'New contact' }));
    const dialog = await screen.findByRole('dialog', { name: 'New contact' });
    expect(within(dialog).getByLabelText(/^Name/)).toHaveFocus();
    expect(within(dialog).getByLabelText('Status')).toHaveValue('qualified');
    await user.type(within(dialog).getByLabelText(/^Name/), 'Lena Park');
    await user.type(within(dialog).getByLabelText('Email'), 'lena@kestrel.example');
    await user.click(within(dialog).getByLabelText('Organization'));
    await user.click(await screen.findByRole('option', { name: /Harbour Logistics/ }));
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Contact saved')).toBeInTheDocument();
    expect(requests.find((r) => r.method === 'POST')?.body).toEqual({
      name: 'Lena Park',
      email: 'lena@kestrel.example',
      phone: null,
      job_title: null,
      notes: null,
      organization_id: 1,
      status: 'qualified',
    });
  });

  it('checks the email address before saving', async () => {
    const { requests } = contactsServer();
    const { user } = renderApp('/contacts');
    await rowNames();
    await user.click(screen.getByRole('button', { name: 'New contact' }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText(/^Name/), 'Lena Park');
    await user.type(within(dialog).getByLabelText('Email'), 'lena at kestrel');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Enter an email address, such as name@company.example',
    );
    expect(requests.some((r) => r.method === 'POST')).toBe(false);
  });

  it("shows a message when the server's error has no field on the form", async () => {
    contactsServer({
      'PATCH /api/contacts/11': {
        status: 422,
        body: { detail: 'Check the highlighted fields', errors: { status: 'Choose a status' } },
      },
    });
    const { user } = renderApp('/contacts');
    await rowNames();
    await user.click(screen.getByRole('button', { name: 'Edit Aisha Karim' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit contact' });
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Choose a status')).toBeInTheDocument();
  });

  it('deletes a contact once confirmed', async () => {
    const { requests } = contactsServer({
      'GET /api/contacts/12/delete-impact': {
        body: { name: 'Tom Reyes', activity_count: 0, deal_count: 0 },
      },
      'DELETE /api/contacts/12': { status: 204 },
    });
    const { user } = renderApp('/contacts');
    await rowNames();
    await user.click(screen.getByRole('button', { name: 'Delete Tom Reyes' }));
    const dialog = await screen.findByRole('dialog', { name: 'Delete contact' });
    await within(dialog).findByText('Delete Tom Reyes?');
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));
    expect(await screen.findByText('Contact deleted')).toBeInTheDocument();
    expect(requests.some((r) => r.method === 'DELETE' && r.path === '/api/contacts/12')).toBe(true);
  });
});
