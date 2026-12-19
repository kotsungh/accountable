import { join } from 'node:path';
import type { Page } from '@playwright/test';
import { expect, heading, people, test } from './helpers';

const PAGE_LIGHT = 'rgb(240, 244, 245)';
const PAGE_DARK = 'rgb(4, 35, 46)';
const BLACK = 'rgb(0, 0, 0)';
// Kept for the check by eye. The folder is ignored by git.
const SHOTS = join(process.cwd(), 'tmp', 'theme');

function initials(page: Page) {
  return page.getByRole('button', { name: `Account menu, ${people.alex.name}` });
}

/** Chooses Light, Dark or System in the user menu. */
async function choose(page: Page, theme: 'Light' | 'Dark' | 'System') {
  await initials(page).click();
  await page.getByRole('menuitemradio', { name: theme }).click();
  await expect(page.getByRole('menu')).toBeHidden();
}

async function ticked(page: Page) {
  await initials(page).click();
  const choice = await page.getByRole('menuitemradio', { checked: true }).textContent();
  await page.keyboard.press('Escape');
  return choice;
}

function pageBackground(page: Page) {
  return page.evaluate(() => getComputedStyle(document.body).backgroundColor);
}

function wonBar(page: Page) {
  return page
    .getByRole('figure', { name: 'Deals won and lost by month' })
    .locator('.recharts-bar')
    .first()
    .locator('.recharts-rectangle')
    .first();
}

/** The mode on the page once the HTML is parsed, before any of the app's own code runs. */
async function recordModeWhenParsed(page: Page) {
  await page.addInitScript(() => {
    document.addEventListener('readystatechange', () => {
      if (document.readyState === 'interactive') {
        (window as unknown as { modeWhenParsed?: string }).modeWhenParsed =
          document.documentElement.dataset.theme;
      }
    });
  });
}

function modeWhenParsed(page: Page) {
  return page.evaluate(() => (window as unknown as { modeWhenParsed?: string }).modeWhenParsed);
}

async function openAndShoot(page: Page, path: string, title: string, name: string) {
  await page.goto(path);
  await expect(heading(page)).toHaveText(title);
  await page.waitForLoadState('networkidle');
  await page.screenshot({ path: join(SHOTS, `${name}.png`), fullPage: true });
}

test('a new visitor gets System, which follows the device without a reload', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/');
  await expect(heading(page)).toHaveText('Dashboard');
  expect(await ticked(page)).toBe('System');
  expect(await pageBackground(page)).toBe(PAGE_LIGHT);

  await page.emulateMedia({ colorScheme: 'dark' });
  await expect.poll(() => pageBackground(page)).toBe(PAGE_DARK);
  await page.emulateMedia({ colorScheme: 'light' });
  await expect.poll(() => pageBackground(page)).toBe(PAGE_LIGHT);
});

test('Dark is remembered after a reload, and is set before the page draws', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await recordModeWhenParsed(page);
  await page.goto('/');
  await expect(heading(page)).toHaveText('Dashboard');

  await choose(page, 'Dark');
  await expect(initials(page)).toBeFocused();
  expect(await pageBackground(page)).toBe(PAGE_DARK);

  await page.reload();
  await expect(heading(page)).toHaveText('Dashboard');
  expect(await modeWhenParsed(page)).toBe('dark');
  expect(await ticked(page)).toBe('Dark');
  expect(await pageBackground(page)).toBe(PAGE_DARK);
});

test('System under a dark device is dark before the page draws', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await recordModeWhenParsed(page);
  await page.goto('/');
  await expect(heading(page)).toHaveText('Dashboard');
  expect(await modeWhenParsed(page)).toBe('dark');
});

test('dark mode carries to another section, and to its dialogs', async ({ page }) => {
  await page.goto('/');
  await choose(page, 'Dark');

  await page
    .getByRole('navigation', { name: 'Sections' })
    .getByRole('link', { name: 'Deals' })
    .click();
  await expect(heading(page)).toHaveText('Deals');
  expect(await pageBackground(page)).toBe(PAGE_DARK);

  await page.getByRole('button', { name: 'New deal' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveCSS('background-color', BLACK);
});

test("the won and lost chart's Won bars change to Sea Mist without a reload", async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/');
  await expect(wonBar(page)).toHaveAttribute('fill', '#073b4c');

  await choose(page, 'Dark');
  await expect(wonBar(page)).toHaveAttribute('fill', '#cdd8db');
});

test('Light stays light on a dark device, and is remembered after a reload', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/');
  await expect(heading(page)).toHaveText('Dashboard');
  expect(await pageBackground(page)).toBe(PAGE_DARK);

  await choose(page, 'Light');
  expect(await pageBackground(page)).toBe(PAGE_LIGHT);

  await page.reload();
  await expect(heading(page)).toHaveText('Dashboard');
  expect(await ticked(page)).toBe('Light');
  expect(await pageBackground(page)).toBe(PAGE_LIGHT);

  await choose(page, 'System');
  await expect.poll(() => pageBackground(page)).toBe(PAGE_DARK);
});

test('the sign-in screen follows the theme', async ({ page }) => {
  await page.goto('/');
  await choose(page, 'Dark');
  await initials(page).click();
  await page.getByRole('menuitem', { name: 'Sign out' }).click();
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
  expect(await pageBackground(page)).toBe(PAGE_DARK);
});

test('screenshots of the dashboard and pipeline in both modes', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.emulateMedia({ colorScheme: 'light' });
  await openAndShoot(page, '/', 'Dashboard', 'dashboard-light');
  await openAndShoot(page, '/pipeline', 'Pipeline', 'pipeline-light');

  await choose(page, 'Dark');
  await openAndShoot(page, '/', 'Dashboard', 'dashboard-dark');
  await openAndShoot(page, '/pipeline', 'Pipeline', 'pipeline-dark');
});
