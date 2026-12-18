import { api, dialog, expectFirstRow, expectRows, idOf, row } from './crm';
import { expect, heading, test } from './helpers';

test('the status filter, and its address', async ({ page }) => {
  await page.goto('/contacts');
  const table = page.getByRole('table');
  const filter = page.getByRole('navigation', { name: 'Filter by status' });
  await expect(filter.getByRole('link', { name: /All/ })).toHaveAttribute('aria-current', 'true');
  await expect(table.locator('tbody tr')).toHaveCount(45);

  await filter.getByRole('link', { name: /Leads/ }).click();
  await expect(page).toHaveURL(/\/contacts\?status=lead$/);
  await expect(filter.getByRole('link', { name: /Leads/ })).toHaveAttribute('aria-current', 'true');
  await expect(filter.getByRole('link', { name: /Leads/ })).toContainText('18');
  await expect(table.locator('tbody tr')).toHaveCount(18);
  for (const status of await table.locator('tbody tr td:nth-child(6)').allInnerTexts())
    expect(status).toBe('Lead');

  await page.goto('/contacts?status=customer');
  await expect(
    page
      .getByRole('navigation', { name: 'Filter by status' })
      .getByRole('link', { name: /Customers/ }),
  ).toHaveAttribute('aria-current', 'true');
  await expect(table.locator('tbody tr')).toHaveCount(15);

  await page.getByRole('searchbox').fill('zzz');
  await expect(table).toContainText('No customers match "zzz".');
});

test('a contact can be saved with no organization, edited and deleted', async ({
  page,
  request,
}) => {
  await page.goto('/contacts');
  await page.getByRole('button', { name: 'New contact' }).click();
  await dialog(page).getByLabel('Name', { exact: true }).fill('Rowan Price');
  await dialog(page).getByLabel('Email').fill('rowan@freelance.example');
  await dialog(page).getByLabel('Job title').fill('Consultant');
  await dialog(page).getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Contact saved')).toBeVisible();
  await expect(row(page, 'Rowan Price')).toContainText('None');

  await row(page, 'Rowan Price').getByRole('link', { name: 'Rowan Price' }).click();
  await expect(heading(page)).toHaveText('Rowan Price');
  await expect(page.getByText('No organization')).toBeVisible();
  await expect(page.getByRole('link', { name: 'rowan@freelance.example' })).toHaveAttribute(
    'href',
    'mailto:rowan@freelance.example',
  );

  // A bad email is caught before saving.
  await page.getByRole('button', { name: 'Edit' }).click();
  await dialog(page).getByLabel('Email').fill('not-an-email');
  await dialog(page).getByRole('button', { name: 'Save' }).click();
  await expect(dialog(page)).toContainText('Enter an email address, such as name@company.example');
  await dialog(page).getByLabel('Email').fill('rowan@price.example');
  await dialog(page).getByLabel('Status').selectOption('qualified');
  await dialog(page).getByRole('button', { name: 'Save' }).click();
  await expect(dialog(page)).toBeHidden();
  await page.reload();
  await expect(page.getByRole('link', { name: 'rowan@price.example' })).toBeVisible();
  await expect(page.locator('.page-header').getByText('Qualified')).toBeVisible();

  // Delete Maria Lopez from the table, with the counts.
  await page.goto('/contacts');
  const maria = await idOf(request, 'contacts', 'Maria Lopez');
  const impact = await api<{ activity_count: number; deal_count: number }>(
    request,
    `/contacts/${maria}/delete-impact`,
  );
  await row(page, 'Maria Lopez').getByRole('button', { name: 'Delete Maria Lopez' }).click();
  const deals = impact.deal_count === 1 ? '1 deal stays' : `${impact.deal_count} deals stay`;
  const activities =
    impact.activity_count === 1 ? 'the 1 activity' : `the ${impact.activity_count} activities`;
  await expect(dialog(page)).toContainText(
    `Delete Maria Lopez? This also deletes ${activities} logged on them. Their ${deals}, with no main contact.`,
  );
  await dialog(page).getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByText('Contact deleted')).toBeVisible();
  await page.reload();
  await expect(row(page, 'Maria Lopez')).toHaveCount(0);
  await page.goto('/deals');
  await expect(row(page, 'Support renewal 2027')).toContainText('None');
});

test("a contact's timeline includes their deals' entries", async ({ page }) => {
  await page.goto('/contacts');
  await page.getByRole('link', { name: 'Aisha Karim' }).click();
  const timeline = page.getByRole('list', { name: 'Timeline' });
  const entry = timeline
    .getByRole('listitem')
    .filter({ hasText: 'Moved from Proposal to Negotiation' });
  await expect(entry).toBeVisible();
  await expect(entry.getByRole('link', { name: 'Store rollout' })).toBeVisible();
  await expect(
    page.getByRole('region', { name: 'Deals' }).getByRole('link', { name: 'Store rollout' }),
  ).toBeVisible();
});

test('contacts: a search finds them by any of its columns, and the columns sort', async ({
  page,
  request,
}) => {
  type Row = {
    name: string;
    organization_name: string | null;
    job_title: string | null;
    email: string | null;
    phone: string | null;
  };
  const contacts = await api<Row[]>(request, '/contacts');
  const matching = (needle: string) =>
    contacts
      .filter((c) =>
        [c.name, c.organization_name, c.job_title, c.email, c.phone].some((v) =>
          v?.toLowerCase().includes(needle),
        ),
      )
      .map((c) => c.name)
      .sort((a, b) => a.localeCompare(b));

  await page.goto('/contacts');
  const table = page.getByRole('table');
  const search = page.getByRole('searchbox', { name: 'Search contacts' });
  // By name, ignoring case.
  const one = contacts[7].name;
  await search.fill(one.toUpperCase());
  await expectRows(table, matching(one.toLowerCase()));
  // By organization.
  await search.fill('kestrel');
  const atKestrel = matching('kestrel');
  expect(atKestrel.length).toBeGreaterThan(1);
  await expectRows(table, atKestrel);
  await search.fill('');

  // Sort by name, both ways.
  const nameHeading = table.getByRole('columnheader', { name: /Name/ });
  const byName = contacts.map((c) => c.name).sort((a, b) => a.localeCompare(b));
  await expect(nameHeading).toHaveAttribute('aria-sort', 'ascending');
  await expectFirstRow(table, byName[0]);
  await nameHeading.getByRole('button').click();
  await expect(nameHeading).toHaveAttribute('aria-sort', 'descending');
  await expectFirstRow(table, byName[byName.length - 1]);
});
