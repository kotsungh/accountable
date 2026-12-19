import type { Page } from '@playwright/test';
import { expect, heading, test } from './helpers';

function searchBox(page: Page) {
  return page.getByRole('combobox', { name: 'Search organizations, contacts and deals' });
}

function results(page: Page) {
  return page.getByRole('listbox', { name: 'Search results' });
}

const finds = [
  {
    kind: 'an organization',
    text: 'HARBOUR LOG',
    name: 'Harbour Logistics',
    path: /\/organizations\/\d+$/,
  },
  { kind: 'a contact', text: 'aisha k', name: 'Aisha Karim', path: /\/contacts\/\d+$/ },
  { kind: 'a deal', text: 'STORE ROLL', name: 'Store rollout', path: /\/deals\/\d+$/ },
];

for (const find of finds) {
  test(`finds ${find.kind} by part of its name, in another case, and opens it`, async ({
    page,
  }) => {
    await page.goto('/pipeline');
    await expect(heading(page)).toHaveText('Pipeline');
    await searchBox(page).fill(find.text);
    const match = results(page).getByRole('option', { name: new RegExp(find.name) });
    await expect(match).toBeVisible();
    await match.click();
    await expect(page).toHaveURL(find.path);
    await expect(heading(page)).toHaveText(find.name);
    await expect(searchBox(page)).toHaveValue('');
  });
}

test('"/" reaches the box, and the keyboard opens a match', async ({ page }) => {
  await page.goto('/');
  await expect(heading(page)).toHaveText('Dashboard');
  await page.keyboard.press('/');
  await expect(searchBox(page)).toBeFocused();
  await page.keyboard.type('harbour');
  await expect(results(page).getByRole('group', { name: /^Organizations, / })).toBeVisible();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(heading(page)).toHaveText('Harbour Logistics');
});

test('says when nothing matches', async ({ page }) => {
  await page.goto('/');
  await searchBox(page).fill('zzzz');
  await expect(page.getByText('No organizations, contacts or deals match "zzzz".')).toBeVisible();
});
