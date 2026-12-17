import { choose, dialog, row, todayLabel } from './crm';
import { expect, heading, test } from './helpers';

test("a deal can't be saved without an organization, but can without a main contact", async ({ page }) => {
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
  await expect(page.getByRole('list', { name: 'Timeline' }).getByRole('listitem').first()).toContainText('Moved from Negotiation to Won');

  // Winning made the main contact a customer, and their timeline says so.
  await page.getByRole('link', { name: 'Aisha Karim' }).click();
  await expect(page.locator('.page-header').getByText('Customer')).toBeVisible();
  await expect(page.getByRole('list', { name: 'Timeline' })).toContainText('Status changed from Lead to Customer');
});

test('the stage bar moves a deal, and Lost asks for a reason', async ({ page }) => {
  await page.goto('/deals');
  await page.getByRole('link', { name: 'Fleet licences, 25 seats' }).click();
  const bar = page.getByRole('group', { name: 'Stage' });
  await bar.getByRole('button', { name: 'Move to Negotiation' }).click();
  await expect(page.getByText('Moved to Negotiation')).toBeVisible();
  await expect(bar.getByRole('button', { name: 'Negotiation, the current stage' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('region', { name: 'Details' })).toContainText('75%');

  await bar.getByRole('button', { name: 'Move to Lost' }).click();
  await expect(dialog(page)).toContainText('Why was this deal lost?');
  await dialog(page).getByLabel('Reason').fill('Chose a cheaper supplier');
  await dialog(page).getByRole('button', { name: 'Save reason' }).click();
  await expect(page.getByRole('region', { name: 'Details' })).toContainText('Chose a cheaper supplier');
  await expect(page.getByRole('list', { name: 'Timeline' }).getByRole('listitem').first()).toContainText(
    'Moved from Negotiation to Lost. Reason: Chose a cheaper supplier',
  );
});
