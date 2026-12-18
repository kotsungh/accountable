import { join } from 'node:path';
import type { Page } from '@playwright/test';
import { expect, heading, test } from './helpers';

const PAGE_LIGHT = 'rgb(240, 244, 245)';
const PAGE_DARK = 'rgb(4, 35, 46)';
const BLACK = 'rgb(0, 0, 0)';
// Kept for the check by eye, then copied to docs/changes/dark-mode/. The folder is ignored by git.
const SHOTS = join(process.cwd(), 'tmp', 'theme');

function toggle(page: Page) {
  return page.getByRole('banner').getByRole('button', { name: 'Dark mode' });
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

test('a new visitor sees light mode', async ({ page }) => {
  await page.goto('/');
  await expect(heading(page)).toHaveText('Dashboard');
  await expect(toggle(page)).toHaveAttribute('aria-pressed', 'false');
  await expect(toggle(page)).toHaveAttribute('title', 'Switch to dark mode');
  expect(await pageBackground(page)).toBe(PAGE_LIGHT);
});

test('dark mode is remembered after a reload, and is set before the page draws', async ({
  page,
}) => {
  await recordModeWhenParsed(page);
  await page.goto('/');
  await expect(heading(page)).toHaveText('Dashboard');

  await toggle(page).click();
  await expect(toggle(page)).toHaveAttribute('aria-pressed', 'true');
  await expect(toggle(page)).toBeFocused();
  expect(await pageBackground(page)).toBe(PAGE_DARK);

  await page.reload();
  await expect(heading(page)).toHaveText('Dashboard');
  expect(await modeWhenParsed(page)).toBe('dark');
  await expect(toggle(page)).toHaveAttribute('aria-pressed', 'true');
  expect(await pageBackground(page)).toBe(PAGE_DARK);
});

test('dark mode carries to another section, and to its dialogs', async ({ page }) => {
  await page.goto('/');
  await toggle(page).click();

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
  await page.goto('/');
  await expect(wonBar(page)).toHaveAttribute('fill', '#073b4c');

  await toggle(page).click();
  await expect(wonBar(page)).toHaveAttribute('fill', '#cdd8db');
});

test('switching back to light mode is remembered after a reload', async ({ page }) => {
  await page.goto('/');
  await toggle(page).click();
  await expect(toggle(page)).toHaveAttribute('aria-pressed', 'true');

  await toggle(page).click();
  await expect(toggle(page)).toHaveAttribute('aria-pressed', 'false');
  expect(await pageBackground(page)).toBe(PAGE_LIGHT);

  await page.reload();
  await expect(heading(page)).toHaveText('Dashboard');
  await expect(toggle(page)).toHaveAttribute('aria-pressed', 'false');
  expect(await pageBackground(page)).toBe(PAGE_LIGHT);
});

test('screenshots of the dashboard and pipeline in both modes', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1000 });
  await openAndShoot(page, '/', 'Dashboard', 'dashboard-light');
  await openAndShoot(page, '/pipeline', 'Pipeline', 'pipeline-light');

  await toggle(page).click();
  await openAndShoot(page, '/', 'Dashboard', 'dashboard-dark');
  await openAndShoot(page, '/pipeline', 'Pipeline', 'pipeline-dark');
});
