import type { Page } from '@playwright/test';
import { dialog } from './crm';
import { expect, heading, test } from './helpers';

const column = (page: Page, stage: string) => page.getByTestId(`column-${stage}`);
const names = (page: Page, stage: string) => column(page, stage).locator('.card__name');
const cardButton = (page: Page, name: string) =>
  page
    .locator('.card')
    .filter({ has: page.locator('.card__name', { hasText: new RegExp(`^${name}$`) }) });

/** Press keys one at a time, as a person would. dnd-kit listens for the arrow keys a moment after Space. */
async function keys(page: Page, ...presses: string[]) {
  for (const key of presses) {
    await page.keyboard.press(key);
    await page.waitForTimeout(200);
  }
}

async function saved(page: Page, action: () => Promise<void>) {
  const response = page.waitForResponse(
    (r) => r.url().includes('/move') && r.request().method() === 'POST',
  );
  await action();
  expect((await response).ok()).toBeTruthy();
}

test('moving between sections with the keyboard', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Tab'); // the skip link
  await page.keyboard.press('Tab'); // the wordmark
  await page.keyboard.press('Tab');
  await expect(
    page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name: 'Dashboard' }),
  ).toBeFocused();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(heading(page)).toHaveText('Organizations');
  await expect(heading(page)).toBeFocused();
  await page.keyboard.press('Tab'); // from the heading to the page's first control
  await expect(page.getByRole('button', { name: 'New organization' })).toBeFocused();
});

test('adding, editing and deleting a record through its dialogs, with Escape returning focus', async ({
  page,
}) => {
  await page.goto('/organizations');
  const newButton = page.getByRole('button', { name: 'New organization' });
  await newButton.focus();
  await page.keyboard.press('Enter');
  await expect(dialog(page)).toBeVisible();
  await expect(dialog(page).getByLabel('Name', { exact: true })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog(page)).toBeHidden();
  await expect(newButton).toBeFocused();

  await page.keyboard.press('Enter');
  await page.keyboard.type('Keyboard Co');
  await page.keyboard.press('Enter'); // Enter in a single-line field saves
  await expect(page.getByText('Organization saved')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Keyboard Co' })).toBeVisible();

  const edit = page.getByRole('button', { name: 'Edit Keyboard Co' });
  await edit.focus();
  await page.keyboard.press('Enter');
  await expect(dialog(page).getByLabel('Name', { exact: true })).toBeFocused();
  await page.keyboard.press('Control+A');
  await page.keyboard.type('Keyboard Company');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('link', { name: 'Keyboard Company' })).toBeVisible();

  const remove = page.getByRole('button', { name: 'Delete Keyboard Company' });
  await remove.focus();
  await page.keyboard.press('Enter');
  await expect(dialog(page)).toContainText('Delete Keyboard Company?');
  await page.keyboard.press('Escape');
  await expect(remove).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(dialog(page).getByRole('button', { name: 'Delete' })).toBeEnabled();
  await dialog(page).getByRole('button', { name: 'Delete' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByText('Organization deleted')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Keyboard Company' })).toHaveCount(0);
});

test('sorting a table with the keyboard', async ({ page }) => {
  await page.goto('/deals');
  const valueHeading = page.getByRole('columnheader', { name: /Value/ }).first();
  await valueHeading.getByRole('button').focus();
  await page.keyboard.press('Enter');
  await expect(valueHeading).toHaveAttribute('aria-sort', 'ascending');
  await page.keyboard.press('Space');
  await expect(valueHeading).toHaveAttribute('aria-sort', 'descending');
  await expect(page.locator('tbody tr').first()).toContainText('$120,000');
});

test('moving a card with Space and the arrow keys', async ({ page }) => {
  await page.goto('/pipeline');
  await expect(names(page, 'qualified').first()).toHaveText('Inventory licences');

  // Space picks up, Right moves to the next stage, Space drops.
  await cardButton(page, 'Inventory licences').focus();
  await saved(page, async () => {
    await keys(page, 'Space', 'ArrowRight', 'Space');
  });
  await expect(names(page, 'proposal')).toContainText(['Inventory licences']);
  await expect(names(page, 'qualified')).not.toContainText(['Inventory licences']);
  await expect(page.locator('[data-stage="proposal"] .column__value')).toHaveText('$289,000');

  // Down moves within the column.
  const before = await names(page, 'new').allInnerTexts();
  await cardButton(page, before[0]).focus();
  await saved(page, async () => {
    await keys(page, 'Space', 'ArrowDown', 'ArrowDown', 'Space');
  });
  await expect(names(page, 'new')).toHaveText([
    before[1],
    before[2],
    before[0],
    before[3],
    before[4],
  ]);

  // Escape puts the card back.
  await cardButton(page, before[1]).focus();
  await keys(page, 'Space', 'ArrowRight', 'Escape');
  await expect(names(page, 'new')).toHaveText([
    before[1],
    before[2],
    before[0],
    before[3],
    before[4],
  ]);

  await page.reload();
  await expect(names(page, 'new')).toHaveText([
    before[1],
    before[2],
    before[0],
    before[3],
    before[4],
  ]);
  await expect(names(page, 'proposal')).toContainText(['Inventory licences']);
});

test('moving a card with its Move menu, and Enter opening the deal', async ({ page }) => {
  await page.goto('/pipeline');
  const menuButton = page.getByRole('button', { name: 'Move Store rollout' });
  await menuButton.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('menu')).toBeVisible();
  await expect(page.getByRole('menuitem', { name: 'Move to Negotiation' })).toHaveCount(0);
  // The menu opens on "Move to New". Won is three down.
  await expect(page.getByRole('menuitem', { name: 'Move to New' })).toBeFocused();
  await saved(page, () => keys(page, 'ArrowDown', 'ArrowDown', 'ArrowDown', 'Enter'));
  await expect(names(page, 'won').first()).toHaveText('Store rollout');
  await expect(cardButton(page, 'Store rollout')).toBeFocused();
  await expect(
    page.locator('[aria-live="polite"]').filter({ hasText: 'Moved Store rollout' }),
  ).toHaveText('Moved Store rollout to Won, position 1 of 5.');

  // Move down within Won.
  await page.getByRole('button', { name: 'Move Store rollout' }).focus();
  await page.keyboard.press('Enter');
  await saved(page, () => keys(page, 'End', 'Enter'));
  await expect(names(page, 'won').nth(1)).toHaveText('Store rollout');

  // Lost from the menu asks for the reason.
  await page.getByRole('button', { name: 'Move Booking suite' }).focus();
  await page.keyboard.press('Enter');
  await keys(page, 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown');
  await expect(page.getByRole('menuitem', { name: 'Move to Lost' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(dialog(page)).toContainText('Why was this deal lost?');
  await saved(page, async () => {
    await page.keyboard.type('Went quiet');
    await page.keyboard.press('Enter');
  });
  await expect(cardButton(page, 'Booking suite')).toContainText('Reason: Went quiet');
  await expect(cardButton(page, 'Booking suite')).toBeFocused();

  await page.keyboard.press('Enter');
  await expect(heading(page)).toHaveText('Booking suite');
});

test('marking a follow-up done with the keyboard', async ({ page }) => {
  await page.goto('/');
  const followUps = page.getByRole('region', { name: 'Follow-ups' });
  const boxes = followUps.getByRole('checkbox');
  await expect(boxes).toHaveCount(10);
  await boxes.first().focus();
  await page.keyboard.press('Space');
  await expect(page.getByText('Follow-up marked done')).toBeVisible();
  await expect(boxes).toHaveCount(9);
  await expect(followUps).toContainText('3 overdue, 6 due in the next 7 days');
});
