import { api, choose, dialog, expectFirstRow, expectRows, idOf, row } from './crm';
import { expect, heading, test } from './helpers';

test('add, search, sort, edit and delete organizations, all kept after a refresh', async ({
  page,
  request,
}) => {
  await page.goto('/organizations');
  const table = page.getByRole('table', { name: 'Organizations' });
  await expect(table.locator('tbody tr')).toHaveCount(15);

  // Add
  await page.getByRole('button', { name: 'New organization' }).click();
  await dialog(page).getByLabel('Name', { exact: true }).fill('Ridgeway Dental');
  await dialog(page).getByLabel('Website').fill('ridgewaydental.example');
  await dialog(page).getByLabel('Industry').fill('Healthcare');
  await dialog(page).getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Organization saved')).toBeVisible();
  await expect(dialog(page)).toBeHidden();
  await expect(row(page, 'Ridgeway Dental')).toContainText('ridgewaydental.example');

  // Search ignores case and matches part of a word
  const search = page.getByRole('searchbox', { name: 'Search organizations' });
  await search.fill('RIDGEWAY');
  await expectRows(table, ['Ridgeway Dental']);
  await search.fill('logist');
  await expectRows(table, ['Granite Point Logistics', 'Harbour Logistics', 'Northgate Freight']);
  await search.fill('zzz');
  await expect(table).toContainText('No organizations match "zzz".');
  await search.fill('');

  // Sort
  const nameHeading = table.getByRole('columnheader', { name: /Name/ });
  await expect(nameHeading).toHaveAttribute('aria-sort', 'ascending');
  await expectFirstRow(table, 'Alder Health Group');
  await nameHeading.getByRole('button').click();
  await expect(nameHeading).toHaveAttribute('aria-sort', 'descending');
  await expectFirstRow(table, 'Westmark Hospitality');
  const valueHeading = table.getByRole('columnheader', { name: /Open value/ });
  await valueHeading.getByRole('button').click();
  // Wait for the sort to show: allInnerTexts() reads at once and doesn't wait.
  await expect(valueHeading).toHaveAttribute('aria-sort', 'ascending');
  const values = await table.locator('tbody tr td:nth-child(6)').allInnerTexts();
  const numbers = values.map((v) => Number(v.replace(/[$,]/g, '')));
  expect(numbers).toEqual([...numbers].sort((a, b) => a - b));

  // Edit
  await row(page, 'Ridgeway Dental').getByRole('button', { name: 'Edit Ridgeway Dental' }).click();
  await dialog(page).getByLabel('Name', { exact: true }).fill('Ridgeway Dental Group');
  await dialog(page).getByRole('button', { name: 'Save' }).click();
  await expect(row(page, 'Ridgeway Dental Group')).toBeVisible();

  await page.reload();
  await expect(row(page, 'Ridgeway Dental Group')).toContainText('Healthcare');

  // Delete, with the counts
  const harbour = await idOf(request, 'organizations', 'Harbour Logistics');
  const impact = await api<{ deal_count: number; activity_count: number; contact_count: number }>(
    request,
    `/organizations/${harbour}/delete-impact`,
  );
  expect(impact.deal_count).toBeGreaterThan(1);
  await row(page, 'Harbour Logistics')
    .getByRole('button', { name: 'Delete Harbour Logistics' })
    .click();
  await expect(dialog(page)).toContainText(
    `Delete Harbour Logistics? This also deletes its ${impact.deal_count} deals and their ${impact.activity_count} activities. Its ${impact.contact_count} contacts stay, with no organization.`,
  );
  await dialog(page).getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByText('Organization deleted')).toBeVisible();
  await page.reload();
  await expect(table.locator('tbody tr')).toHaveCount(15);
  await expect(row(page, 'Harbour Logistics')).toHaveCount(0);

  // Its contacts stay, with no organization, and its deals are gone.
  await page.goto('/contacts');
  await expect(row(page, 'Sam Adeyemi')).toContainText('None');
  await page.goto('/deals');
  await expect(row(page, 'Warehouse licence expansion')).toHaveCount(0);
});

test("an organization's page lists its contacts and deals, and Add contact starts with it filled in", async ({
  page,
}) => {
  await page.goto('/organizations');
  await page.getByRole('link', { name: 'Harbour Logistics', exact: true }).click();
  await expect(heading(page)).toHaveText('Harbour Logistics');
  const contacts = page.getByRole('table', { name: 'Contacts at Harbour Logistics' });
  const deals = page.getByRole('table', { name: 'Deals with Harbour Logistics' });
  await expectRows(contacts, ['Maria Lopez', 'Sam Adeyemi', 'Tom Okafor']);
  await expectRows(deals, [
    'Support contract 2026',
    'Support renewal 2027',
    'Warehouse licence expansion',
  ]);

  await page.getByRole('button', { name: 'Add contact' }).click();
  await expect(dialog(page).getByLabel('Organization', { exact: true })).toHaveText(
    'Harbour Logistics',
  );
  await dialog(page).getByLabel('Name', { exact: true }).fill('Ada Moss');
  await dialog(page).getByRole('button', { name: 'Save' }).click();
  await expect(contacts.getByRole('link', { name: 'Ada Moss' })).toBeVisible();

  await page.getByRole('button', { name: 'Add deal' }).click();
  await expect(dialog(page).getByLabel('Organization', { exact: true })).toHaveText(
    'Harbour Logistics',
  );
  await dialog(page).getByLabel('Name', { exact: true }).fill('Depot scanners');
  await dialog(page).getByLabel('Value in US dollars').fill('12000');
  await choose(page, 'Main contact', 'Ada Moss');
  await dialog(page).getByRole('button', { name: 'Save' }).click();
  await expect(deals.getByRole('link', { name: 'Depot scanners' })).toBeVisible();
  await expect(deals.getByRole('row', { name: /Depot scanners/ })).toContainText('Ada Moss');
});
