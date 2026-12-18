import { expect, heading, test } from './helpers';
import { SECTIONS } from './sections';

test('the app opens on the dashboard with sample data', async ({ page }) => {
  await page.goto('/');
  await expect(heading(page)).toHaveText('Dashboard');
  await expect(page.getByTestId('figure-open')).toHaveText('$835,000');
  await expect(
    page.getByRole('list', { name: 'Recent activity' }).getByRole('listitem'),
  ).toHaveCount(10);
});

test('every section shows the top band, its heading and sample data', async ({ page }) => {
  const evidence: Record<string, RegExp> = {
    Dashboard: /Open pipeline/,
    Organizations: /Harbour Logistics/,
    Contacts: /Maria Lopez/,
    Deals: /Store rollout/,
    Pipeline: /Booking suite/,
  };
  for (const section of SECTIONS) {
    await page.goto(section.path);
    await expect(page.getByRole('banner')).toContainText('Accountable');
    await expect(
      page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name: section.name }),
    ).toHaveAttribute('aria-current', 'page');
    await expect(heading(page)).toHaveText(section.name);
    await expect(page.locator('main')).toContainText(evidence[section.name]);
  }
});

test('no request leaves the computer', async ({ page, externalRequests }) => {
  for (const section of SECTIONS) {
    await page.goto(section.path);
    await page.waitForLoadState('networkidle');
  }
  // Fonts come with the app: every font file is served locally.
  const fonts = await page.evaluate(() =>
    performance
      .getEntriesByType('resource')
      .map((e) => e.name)
      .filter((n) => /\.woff2?/.test(n)),
  );
  expect(fonts.length).toBeGreaterThan(0);
  for (const font of fonts) expect(new URL(font).hostname).toBe('localhost');
  expect(externalRequests).toEqual([]);
});
