import type { Locator, Page } from '@playwright/test';
import { api, dialog, idOf, row, todayLabel } from './crm';
import { drag, expect, heading, test } from './helpers';

const column = (page: Page, stage: string) => page.getByTestId(`column-${stage}`);
const card = (page: Page, stage: string, name: string): Locator =>
  column(page, stage)
    .locator('.card')
    .filter({ has: page.locator('.card__name', { hasText: new RegExp(`^${name}$`) }) });
const names = (page: Page, stage: string) => column(page, stage).locator('.card__name');

/** Drag a card and wait for the server to save the move. */
async function dragAndSave(
  page: Page,
  from: Locator,
  to: Locator,
  where: 'top' | 'middle' | 'bottom' = 'middle',
) {
  const saved = page.waitForResponse(
    (r) => r.url().includes('/move') && r.request().method() === 'POST',
  );
  await drag(page, from, to, where);
  expect((await saved).ok()).toBeTruthy();
}

test('a card dragged to another column changes its stage and probability, and every total changes at once', async ({
  page,
}) => {
  await page.goto('/pipeline');
  await expect(page.getByTestId('board-expected')).toHaveText('$380,575');
  const qualifiedValue = page.locator('[data-stage="qualified"] .column__value');
  const proposalValue = page.locator('[data-stage="proposal"] .column__value');
  await expect(qualifiedValue).toHaveText('$231,500');
  await expect(proposalValue).toHaveText('$248,000');

  await dragAndSave(
    page,
    card(page, 'qualified', 'Inventory licences'),
    card(page, 'proposal', 'Annual licences'),
    'top',
  );
  await expect(card(page, 'proposal', 'Inventory licences')).toBeVisible();
  await expect(card(page, 'qualified', 'Inventory licences')).toHaveCount(0);
  // Qualified loses $41,000 and Proposal gains it. Expected revenue rises by a quarter of $41,000.
  await expect(qualifiedValue).toHaveText('$190,500');
  await expect(proposalValue).toHaveText('$289,000');
  await expect(page.getByTestId('board-expected')).toHaveText('$390,825');
  await expect(page.getByTestId('board-open-value')).toHaveText('$835,000');

  await page.goto('/deals');
  await expect(row(page, 'Inventory licences')).toContainText('Proposal');
  await expect(row(page, 'Inventory licences')).toContainText('50%');
});

test('a card dropped higher or lower in its own column stays there after a refresh', async ({
  page,
}) => {
  await page.goto('/pipeline');
  // Wait for the board to load: allInnerTexts() reads at once and doesn't wait.
  await expect(names(page, 'new')).toHaveCount(5);
  const before = await names(page, 'new').allInnerTexts();
  const [first, second, , , last] = before;

  // The second card to the bottom.
  await dragAndSave(page, card(page, 'new', second), card(page, 'new', last), 'bottom');
  await expect(names(page, 'new')).toHaveText([first, before[2], before[3], last, second]);
  // The bottom card to the top.
  await dragAndSave(page, card(page, 'new', second), card(page, 'new', first), 'top');
  await expect(names(page, 'new')).toHaveText([second, first, before[2], before[3], last]);
  // A card into the middle.
  await dragAndSave(page, card(page, 'new', last), card(page, 'new', first), 'bottom');
  const expected = [second, last, first, before[2], before[3]];
  await expect(names(page, 'new')).toHaveText(expected);

  await page.reload();
  await expect(names(page, 'new')).toHaveText(expected);
});

test('a card can be dropped into an empty column', async ({ page, request }) => {
  // Empty the Negotiation column first.
  const board = await api<{ columns: { stage: string; deals: { id: number }[] }[] }>(
    request,
    '/pipeline',
  );
  for (const deal of board.columns.find((c) => c.stage === 'negotiation')!.deals) {
    expect(
      (await request.post(`/api/deals/${deal.id}/move`, { data: { stage: 'proposal' } })).ok(),
    ).toBeTruthy();
  }
  await page.goto('/pipeline');
  await expect(column(page, 'negotiation')).toContainText('No deals');
  await dragAndSave(page, card(page, 'new', 'POS onboarding'), column(page, 'negotiation'));
  await expect(names(page, 'negotiation')).toHaveText(['POS onboarding']);
  await page.reload();
  await expect(names(page, 'negotiation')).toHaveText(['POS onboarding']);
  await expect(page.locator('[data-stage="negotiation"] .column__sub')).toHaveText(
    'Expected $6,750',
  );
});

test('a drop on Lost asks for a reason, which shows on the deal and in its timeline', async ({
  page,
}) => {
  await page.goto('/pipeline');
  await drag(
    page,
    card(page, 'proposal', 'Scheduling platform'),
    card(page, 'lost', 'Quality tracking pilot'),
    'top',
  );
  await expect(dialog(page)).toContainText('Why was this deal lost?');
  await expect(card(page, 'lost', 'Scheduling platform')).toBeVisible();
  const saved = page.waitForResponse((r) => r.url().includes('/move'));
  await dialog(page).getByLabel('Reason').fill('Chose a cheaper supplier');
  await dialog(page).getByRole('button', { name: 'Save reason' }).click();
  expect((await saved).ok()).toBeTruthy();
  await expect(card(page, 'lost', 'Scheduling platform')).toContainText(
    'Reason: Chose a cheaper supplier',
  );

  await card(page, 'lost', 'Scheduling platform').click();
  await expect(heading(page)).toHaveText('Scheduling platform');
  await expect(page.getByRole('region', { name: 'Details' })).toContainText(
    'Chose a cheaper supplier',
  );
  await expect(
    page.getByRole('list', { name: 'Timeline' }).getByRole('listitem').first(),
  ).toContainText('Moved from Proposal to Lost. Reason: Chose a cheaper supplier');
});

test('the reason can be skipped, and Escape counts as Skip', async ({ page }) => {
  await page.goto('/pipeline');
  let saved = page.waitForResponse((r) => r.url().includes('/move'));
  await drag(page, card(page, 'new', 'Route planning pilot'), column(page, 'lost'), 'bottom');
  await dialog(page).getByRole('button', { name: 'Skip' }).click();
  expect((await saved).ok()).toBeTruthy();

  saved = page.waitForResponse((r) => r.url().includes('/move'));
  await drag(page, card(page, 'new', 'POS onboarding'), column(page, 'lost'), 'bottom');
  await expect(dialog(page)).toBeVisible();
  await page.keyboard.press('Escape');
  expect((await saved).ok()).toBeTruthy();
  await expect(dialog(page)).toBeHidden();

  await page.reload();
  await expect(card(page, 'lost', 'Route planning pilot')).toBeVisible();
  await expect(card(page, 'lost', 'POS onboarding')).not.toContainText('Reason');
  await page.goto('/deals');
  await row(page, 'Route planning pilot')
    .getByRole('link', { name: 'Route planning pilot' })
    .click();
  await expect(
    page.getByRole('list', { name: 'Timeline' }).getByRole('listitem').first(),
  ).toHaveText(/Moved from New to Lost(?!\.)/);
});

test("a drop on Won sets today's close date and makes the contact a customer", async ({
  page,
  request,
}) => {
  await page.goto('/pipeline');
  const aisha = await idOf(request, 'contacts', 'Aisha Karim');
  expect((await api<{ status: string }>(request, `/contacts/${aisha}`)).status).toBe('lead');

  await dragAndSave(
    page,
    card(page, 'negotiation', 'Store rollout'),
    card(page, 'won', 'Pharmacy licences, 60 seats'),
    'top',
  );
  await expect(names(page, 'won').first()).toHaveText('Store rollout');
  await page.goto('/deals');
  await expect(row(page, 'Store rollout')).toContainText(todayLabel());
  await expect(row(page, 'Store rollout')).toContainText('100%');

  await page.goto(`/contacts/${aisha}`);
  await expect(page.locator('.page-header').getByText('Customer')).toBeVisible();
  await expect(page.getByRole('list', { name: 'Timeline' })).toContainText(
    'Status changed from Lead to Customer',
  );
});

test('"Add deal" in a column starts the deal at that stage', async ({ page }) => {
  await page.goto('/pipeline');
  await page.getByRole('button', { name: 'Add deal at Negotiation' }).click();
  await expect(dialog(page).getByLabel('Stage')).toHaveValue('negotiation');
  await expect(dialog(page).getByLabel('Probability %')).toHaveValue('75');
  await dialog(page).getByLabel('Name', { exact: true }).fill('Dispatch app licences');
  await dialog(page).getByLabel('Organization', { exact: true }).click();
  await page.getByRole('combobox').last().fill('Northgate');
  await page.getByRole('option', { name: /^Northgate Freight/ }).click();
  await dialog(page).getByLabel('Value in US dollars').fill('25000');
  await dialog(page).getByRole('button', { name: 'Save' }).click();
  await expect(names(page, 'negotiation').first()).toHaveText('Dispatch app licences');
});

test('late cards stand out', async ({ page }) => {
  await page.goto('/pipeline');
  for (const [stage, name] of [
    ['qualified', 'Support renewal'],
    ['proposal', 'Annual licences'],
    ['negotiation', 'Booking suite'],
  ]) {
    await expect(card(page, stage, name).getByText('Late', { exact: true })).toBeVisible();
    await expect(card(page, stage, name).locator('.card__date--late')).toBeVisible();
  }
  await expect(page.locator('.board').getByText('Late', { exact: true })).toHaveCount(3);
  await expect(page.getByTestId('board-late-count')).toHaveText('3');
});

test('two moves made before the first is saved are both kept, and the board still shows new deals', async ({
  page,
}) => {
  // Hold each move at the server for a while, so the second drop comes before the first is saved.
  await page.route('**/api/deals/*/move', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1_500));
    await route.continue();
  });
  let saved = 0;
  page.on('response', (r) => {
    if (r.url().includes('/move') && r.request().method() === 'POST' && r.ok()) saved += 1;
  });
  await page.goto('/pipeline');
  await drag(
    page,
    card(page, 'qualified', 'Inventory licences'),
    card(page, 'proposal', 'Annual licences'),
    'top',
  );
  await drag(
    page,
    card(page, 'new', 'POS onboarding'),
    card(page, 'qualified', 'Support renewal'),
    'top',
  );
  await expect.poll(() => saved, { timeout: 10_000 }).toBe(2);
  await page.unroute('**/api/deals/*/move');

  await expect(card(page, 'proposal', 'Inventory licences')).toBeVisible();
  await expect(card(page, 'qualified', 'POS onboarding')).toBeVisible();
  // The board still takes in what the server sends: a deal added now appears.
  await page.getByRole('button', { name: 'Add deal at Negotiation' }).click();
  await dialog(page).getByLabel('Name', { exact: true }).fill('Dispatch app licences');
  await dialog(page).getByLabel('Organization', { exact: true }).click();
  await page.getByRole('combobox').last().fill('Northgate');
  await page.getByRole('option', { name: /^Northgate Freight/ }).click();
  await dialog(page).getByLabel('Value in US dollars').fill('25000');
  await dialog(page).getByRole('button', { name: 'Save' }).click();
  await expect(names(page, 'negotiation').first()).toHaveText('Dispatch app licences');

  await page.reload();
  await expect(card(page, 'proposal', 'Inventory licences')).toBeVisible();
  await expect(card(page, 'qualified', 'POS onboarding')).toBeVisible();
});

test('a move the server refuses goes back, with a message saying why', async ({
  page,
  consoleErrors,
}) => {
  await page.route('**/api/deals/*/move', (route) =>
    route.fulfill({
      status: 409,
      contentType: 'application/json',
      body: JSON.stringify({ detail: 'That deal was changed elsewhere.' }),
    }),
  );
  await page.goto('/pipeline');
  const total = await page.getByTestId('board-expected').innerText();
  await drag(
    page,
    card(page, 'qualified', 'Inventory licences'),
    card(page, 'proposal', 'Annual licences'),
    'top',
  );
  await expect(
    page.getByText("Inventory licences couldn't be moved. That deal was changed elsewhere."),
  ).toBeVisible();
  await expect(card(page, 'qualified', 'Inventory licences')).toBeVisible();
  await expect(card(page, 'proposal', 'Inventory licences')).toHaveCount(0);
  await expect(page.getByTestId('board-expected')).toHaveText(total);
  // Chrome logs the refused request itself. That one line is expected here; any other still fails.
  const refused = consoleErrors.filter((e) => /status of 409 .*\/api\/deals\/\d+\/move/.test(e));
  expect(refused).toHaveLength(1);
  consoleErrors.splice(consoleErrors.indexOf(refused[0]), 1);
});
