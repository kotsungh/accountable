import type { Page } from '@playwright/test';
import { api } from './crm';
import { expect, resetData, test } from './helpers';

/** The id that appears most often. */
function busiest(ids: (number | null)[]): number {
  const counts = new Map<number, number>();
  for (const id of ids) if (id !== null) counts.set(id, (counts.get(id) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0];
}

// With 3,000 of each record, every page shows its content and every search answers in under a second.
const LIMIT_MS = 1_000;

const pages = [
  { name: 'Dashboard', path: '/', ready: (page: Page) => page.getByTestId('figure-open') },
  {
    name: 'Organizations',
    path: '/organizations',
    ready: (page: Page) => page.getByText('Showing 1–50 of 3,000'),
  },
  {
    name: 'Contacts',
    path: '/contacts',
    ready: (page: Page) => page.getByText('Showing 1–50 of 3,000'),
  },
  { name: 'Deals', path: '/deals', ready: (page: Page) => page.getByText('Showing 1–50 of 3,000') },
  { name: 'Pipeline', path: '/pipeline', ready: (page: Page) => page.locator('.card').first() },
];

test.describe.configure({ timeout: 120_000 });

test('with the large data set, every page, record pages included, shows its content and every search answers in under a second', async ({
  page,
  request,
}) => {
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
    await page
      .getByRole('navigation', { name: 'Sections' })
      .getByRole('link', { name: target.name })
      .click();
    await expect(target.ready(page)).toBeVisible();
    timings[`go to ${target.name}`] = Date.now() - start;
  }

  // Each kind of record's page, for the record with the most linked records.
  const deals = await api<
    { id: number; name: string; organization_id: number; contact_id: number | null }[]
  >(request, '/deals');
  const orgId = busiest(deals.map((d) => d.organization_id));
  const contactId = busiest(deals.map((d) => d.contact_id));
  const deal = deals.find((d) => d.contact_id === contactId)!;
  const records = [
    {
      name: 'organization',
      path: `/organizations/${orgId}`,
      title: (await api<{ name: string }>(request, `/organizations/${orgId}`)).name,
      timeline: false,
    },
    {
      name: 'contact',
      path: `/contacts/${contactId}`,
      title: (await api<{ name: string }>(request, `/contacts/${contactId}`)).name,
      timeline: true,
    },
    { name: 'deal', path: `/deals/${deal.id}`, title: deal.name, timeline: true },
  ];
  for (const record of records) {
    await page.goto(record.path);
    await expect(page.locator('#page-heading')).toHaveText(record.title, { timeout: 30_000 });
  }
  for (const record of records) {
    const start = Date.now();
    await page.goto(record.path);
    await expect(page.locator('#page-heading')).toHaveText(record.title);
    if (record.timeline)
      await expect(
        page.getByRole('list', { name: 'Timeline' }).getByRole('listitem').first(),
      ).toBeVisible();
    timings[`open the ${record.name} page`] = Date.now() - start;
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

  console.log(
    Object.entries(timings)
      .map(([k, v]) => `${k}: ${v} ms`)
      .join('\n'),
  );
  const slow = Object.fromEntries(Object.entries(timings).filter(([, v]) => v >= LIMIT_MS));
  expect(slow).toEqual({});
});
