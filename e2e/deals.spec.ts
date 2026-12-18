import { api, choose, dialog, firstColumn, idOf, row, todayLabel } from './crm';
import { expect, heading, test } from './helpers';

test("a deal can't be saved without an organization, but can without a main contact", async ({
  page,
}) => {
  await page.goto('/deals');
  await page.getByRole('button', { name: 'New deal' }).click();
  await dialog(page).getByLabel('Name', { exact: true }).fill('Kiosk licences');
  await dialog(page).getByLabel('Value in US dollars').fill('48000');
  await dialog(page).getByRole('button', { name: 'Save' }).click();
  await expect(dialog(page).locator('.field__error')).toHaveText('Choose an organization');
  await expect(dialog(page)).toBeVisible();

  await choose(page, 'Organization', 'Kestrel Pharmacies');
  await dialog(page).getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Deal saved')).toBeVisible();

  // The value entered in dollars shows the same after a refresh.
  await page.reload();
  const saved = row(page, 'Kiosk licences');
  await expect(saved).toContainText('$48,000');
  await expect(saved).toContainText('Kestrel Pharmacies');
  await expect(saved).toContainText('None');
  await expect(saved).toContainText('New');
  await expect(saved).toContainText('10%');
  await expect(saved).toContainText('$4,800');
});

test('late deals stand out in the table', async ({ page }) => {
  await page.goto('/deals');
  for (const name of ['Annual licences', 'Booking suite', 'Support renewal']) {
    await expect(row(page, name).getByText('Late', { exact: true })).toBeVisible();
  }
  await expect(page.getByRole('table').getByText('Late', { exact: true })).toHaveCount(3);
});

test('a stage changed in the form follows the move rules', async ({ page }) => {
  await page.goto('/deals');
  await row(page, 'Store rollout').getByRole('button', { name: 'Edit Store rollout' }).click();
  await expect(dialog(page).getByLabel('Probability %')).toHaveValue('75');
  await dialog(page).getByLabel('Stage').selectOption('won');
  await expect(dialog(page).getByLabel('Probability %')).toHaveValue('100');
  await dialog(page).getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Deal saved')).toBeVisible();

  const won = row(page, 'Store rollout');
  await expect(won).toContainText('Won');
  await expect(won).toContainText('100%');
  await expect(won).toContainText(todayLabel());

  await won.getByRole('link', { name: 'Store rollout' }).click();
  await expect(heading(page)).toHaveText('Store rollout');
  await expect(
    page.getByRole('list', { name: 'Timeline' }).getByRole('listitem').first(),
  ).toContainText('Moved from Negotiation to Won');

  // Winning made the main contact a customer, and their timeline says so.
  await page.getByRole('link', { name: 'Aisha Karim' }).click();
  await expect(page.locator('.page-header').getByText('Customer')).toBeVisible();
  await expect(page.getByRole('list', { name: 'Timeline' })).toContainText(
    'Status changed from Lead to Customer',
  );
});

test('the stage bar moves a deal, and Lost asks for a reason', async ({ page }) => {
  await page.goto('/deals');
  await page.getByRole('link', { name: 'Fleet licences, 25 seats' }).click();
  const bar = page.getByRole('group', { name: 'Stage' });
  await bar.getByRole('button', { name: 'Move to Negotiation' }).click();
  await expect(page.getByText('Moved to Negotiation')).toBeVisible();
  await expect(bar.getByRole('button', { name: 'Negotiation, the current stage' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.getByRole('region', { name: 'Details' })).toContainText('75%');

  await bar.getByRole('button', { name: 'Move to Lost' }).click();
  await expect(dialog(page)).toContainText('Why was this deal lost?');
  await dialog(page).getByLabel('Reason').fill('Chose a cheaper supplier');
  await dialog(page).getByRole('button', { name: 'Save reason' }).click();
  await expect(page.getByRole('region', { name: 'Details' })).toContainText(
    'Chose a cheaper supplier',
  );
  await expect(
    page.getByRole('list', { name: 'Timeline' }).getByRole('listitem').first(),
  ).toContainText('Moved from Negotiation to Lost. Reason: Chose a cheaper supplier');
});

test('deals: a search finds them by any of its columns, and the columns sort', async ({
  page,
  request,
}) => {
  type Row = {
    name: string;
    organization_name: string;
    contact_name: string | null;
    stage: string;
    value_cents: number;
  };
  const deals = await api<Row[]>(request, '/deals');
  await page.goto('/deals');
  const table = page.getByRole('table');
  const search = page.getByRole('searchbox', { name: 'Search deals' });

  // By organization, ignoring case.
  const harbour = deals
    .filter((d) => d.organization_name === 'Harbour Logistics')
    .map((d) => d.name);
  expect(harbour.length).toBeGreaterThan(1);
  await search.fill('HARBOUR LOGISTICS');
  await expect(table.locator('tbody tr')).toHaveCount(harbour.length);
  expect((await firstColumn(table)).sort()).toEqual([...harbour].sort());
  // By main contact.
  await search.fill('aisha karim');
  const aisha = deals.filter((d) => d.contact_name === 'Aisha Karim').map((d) => d.name);
  await expect(table.locator('tbody tr')).toHaveCount(aisha.length);
  await expect(row(page, aisha[0])).toBeVisible();
  await search.fill('');

  // Sort by value, both ways.
  const valueHeading = table.getByRole('columnheader', { name: /^Value/ });
  const values = async () =>
    (await table.locator('tbody tr td:nth-child(5)').allInnerTexts()).map((v) =>
      Number(v.replace(/[$,]/g, '')),
    );
  await valueHeading.getByRole('button').click();
  await expect(valueHeading).toHaveAttribute('aria-sort', 'ascending');
  const ascending = await values();
  expect(ascending).toEqual([...ascending].sort((a, b) => a - b));
  await valueHeading.getByRole('button').click();
  await expect(valueHeading).toHaveAttribute('aria-sort', 'descending');
  const descending = await values();
  expect(descending).toEqual([...descending].sort((a, b) => b - a));
  expect(descending[0]).toBe(Math.max(...deals.map((d) => d.value_cents / 100)));
});

test('a deal is deleted with its activities, and stays gone after a refresh', async ({
  page,
  request,
}) => {
  const id = await idOf(request, 'deals', 'Store rollout');
  const impact = await api<{ activity_count: number }>(request, `/deals/${id}/delete-impact`);
  expect(impact.activity_count).toBeGreaterThan(1);
  await page.goto('/deals');
  await row(page, 'Store rollout').getByRole('button', { name: 'Delete Store rollout' }).click();
  await expect(dialog(page)).toContainText(
    `Delete Store rollout? This also deletes its ${impact.activity_count} activities, including its changes of stage.`,
  );
  await dialog(page).getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByText('Deal deleted')).toBeVisible();
  await page.reload();
  await expect(row(page, 'Store rollout')).toHaveCount(0);
  expect((await request.get(`/api/deals/${id}`)).status()).toBe(404);
});

test('a deal added at Won closes today and counts as won this month', async ({ page, request }) => {
  type Figures = { won_this_month: { count: number; value_cents: number } };
  const before = (await api<Figures>(request, '/dashboard')).won_this_month;
  await page.goto('/pipeline');
  await page.getByRole('button', { name: 'Add deal at Won' }).click();
  await expect(dialog(page).getByLabel('Close date')).toHaveValue(
    new Date().toLocaleDateString('en-CA'),
  );
  await dialog(page).getByLabel('Name', { exact: true }).fill('Signed kiosk order');
  await choose(page, 'Organization', 'Kestrel Pharmacies');
  await dialog(page).getByLabel('Value in US dollars').fill('12000');
  await dialog(page).getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Deal saved')).toBeVisible();
  await page.goto('/deals');
  await expect(row(page, 'Signed kiosk order')).toContainText(todayLabel());
  const after = (await api<Figures>(request, '/dashboard')).won_this_month;
  expect(after).toEqual({ count: before.count + 1, value_cents: before.value_cents + 1_200_000 });
});
