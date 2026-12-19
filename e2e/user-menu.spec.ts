import type { Page } from '@playwright/test';
import { expect, heading, people, test } from './helpers';
import { SECTIONS } from './sections';

function initials(page: Page) {
  return page.getByRole('button', { name: `Account menu, ${people.alex.name}` });
}

const signInHeading = (page: Page) => page.getByRole('heading', { name: 'Sign in' });

test("the menu shows the signed-in person's name and email", async ({ page }) => {
  await page.goto('/');
  await expect(initials(page)).toHaveText('AT');
  await initials(page).click();
  const menu = page.getByRole('menu');
  await expect(menu).toContainText(people.alex.name);
  await expect(menu).toContainText(people.alex.email);
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(initials(page)).toBeFocused();
});

test('signing out shows the sign-in screen at every address, and back reaches nothing', async ({
  page,
}) => {
  await page.goto('/');
  await expect(heading(page)).toHaveText('Dashboard');
  await page
    .getByRole('navigation', { name: 'Sections' })
    .getByRole('link', { name: 'Deals' })
    .click();
  await expect(heading(page)).toHaveText('Deals');
  await initials(page).click();
  await page.getByRole('menuitem', { name: 'Sign out' }).click();
  await expect(signInHeading(page)).toBeVisible();
  await expect(page.getByText("You've signed out.")).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Sections' })).toHaveCount(0);

  await page.goBack();
  await expect(page).toHaveURL(/\/$/);
  await expect(signInHeading(page)).toBeVisible();
  for (const section of SECTIONS) {
    await page.goto(section.path);
    await expect(signInHeading(page)).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Sections' })).toHaveCount(0);
  }
});
