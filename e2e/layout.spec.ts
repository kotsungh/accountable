import { join } from 'node:path';
import { expect, heading, test } from './helpers';
import { SECTIONS } from './sections';

const WIDTHS = [1280, 1920];
// A record page of each kind, from the sample data.
const RECORDS = [
  { name: 'organization', path: '/organizations/1', heading: 'Harbour Logistics' },
  { name: 'contact', path: '/contacts/4', heading: 'Aisha Karim' },
  { name: 'deal', path: '/deals/16', heading: 'Store rollout' },
];
// Kept for the check by eye. The folder is ignored by git.
const SHOTS = join(process.cwd(), 'tmp', 'layout');

const pages = [
  ...SECTIONS.map((s) => ({ name: s.name.toLowerCase(), path: s.path, heading: s.name })),
  ...RECORDS,
];

for (const width of WIDTHS) {
  for (const target of pages) {
    test(`${target.name} at ${width} pixels: no sideways scrolling`, async ({ page }) => {
      await page.setViewportSize({ width, height: 1000 });
      await page.goto(target.path);
      await expect(heading(page)).toHaveText(target.heading);
      await page.waitForLoadState('networkidle');
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
      await page.screenshot({ path: join(SHOTS, `${target.name}-${width}.png`), fullPage: true });
    });
  }

  test(`the pipeline's six columns are all visible at ${width} pixels`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto('/pipeline');
    const columns = page.locator('.column');
    await expect(columns).toHaveCount(6);
    for (let i = 0; i < 6; i++) {
      const box = (await columns.nth(i).boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
      if (width === 1280) expect(box.width).toBeGreaterThanOrEqual(180);
    }
  });
}
