import type { Page } from '@playwright/test';
import { expect, resetData, test } from './helpers';

// With 3,000 of each record, every page shows its content and every search answers in under a second.
const LIMIT_MS = 1_000;

const pages = [
  { name: 'Dashboard', path: '/', ready: (page: Page) => page.getByTestId('figure-open') },
  { name: 'Organizations', path: '/organizations', ready: (page: Page) => page.getByText('Showing 1–50 of 3,000') },
  { name: 'Contacts', path: '/contacts', ready: (page: Page) => page.getByText('Showing 1–50 of 3,000') },
  { name: 'Deals', path: '/deals', ready: (page: Page) => page.getByText('Showing 1–50 of 3,000') },
  { name: 'Pipeline', path: '/pipeline', ready: (page: Page) => page.locator('.card').first() },
];

test.describe.configure({ timeout: 120_000 });

test('with the large data set, every page shows its content and every search answers in under a second', async ({ page, request }) => {
  await resetData(request, 'large');
  // Visit each page once first: the development server compiles each module on its first use.
  for (const target of pages) {
    await page.goto(target.path);
    await expect(target.ready(page)).toBeVisible({ timeout: 30_000 });
  }

  const timings: Record<string, number> = {};
  for (const target of pages) {
    // A fresh load of the page, as when it's opened from its address.
    let start = Date.now();
    await page.goto(target.path);
    await expect(target.ready(page)).toBeVisible();
    timings[`open ${target.name}`] = Date.now() - start;

    // Moving to it from another section.
    await page.goto('/organizations/1');
    await expect(page.locator('#page-heading')).not.toHaveText('');
    start = Date.now();
    await page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name: target.name }).click();
    await expect(target.ready(page)).toBeVisible();
    timings[`go to ${target.name}`] = Date.now() - start;
  }

  for (const [path, noun, term] of [
    ['/organizations', 'organizations', 'harbour'],
    ['/contacts', 'contacts', 'maria'],
    ['/deals', 'deals', 'licences 12'],
  ]) {
    await page.goto(path);
    await expect(page.getByText('Showing 1–50 of 3,000')).toBeVisible();
    const box = page.getByRole('searchbox', { name: `Search ${noun}` });
    const start = Date.now();
    await box.fill(term);
    await expect(page.getByText(/^Showing .* of (\d|[12],?\d)/)).not.toHaveText(/of 3,000$/);
    timings[`search ${noun}`] = Date.now() - start;
  }

  console.log(Object.entries(timings).map(([k, v]) => `${k}: ${v} ms`).join('\n'));
  const slow = Object.fromEntries(Object.entries(timings).filter(([, v]) => v >= LIMIT_MS));
  expect(slow).toEqual({});
});
