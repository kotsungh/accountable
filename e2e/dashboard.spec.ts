import type { APIRequestContext } from '@playwright/test';
import { api, idOf } from './crm';
import { expect, test } from './helpers';

type Dashboard = {
  open: { count: number; value_cents: number; expected_revenue_cents: number; late_count: number };
  won_this_month: { count: number; value_cents: number };
  win_rate: { won: number; closed: number; percent: number | null };
  months: { won_count: number; won_value_cents: number; lost_count: number }[];
  by_stage: { stage: string; count: number; value_cents: number; expected_revenue_cents: number }[];
  funnel: { stage: string; count: number; value_cents: number }[];
  follow_ups: {
    description: string;
    follow_up_state: string;
    deal_name: string | null;
    contact_name: string | null;
    organization_name: string | null;
  }[];
  recent: { description: string }[];
};

const money = (cents: number) => `$${Math.round(cents / 100).toLocaleString('en-US')}`;
const short = (cents: number) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    notation: 'compact',
    maximumSignificantDigits: 3,
  }).format(Math.round(cents / 100));

const figures = (request: APIRequestContext) => api<Dashboard>(request, '/dashboard');

test('every figure matches the data', async ({ page, request }) => {
  const data = await figures(request);
  await page.goto('/');
  await expect(page.getByTestId('figure-open')).toHaveText(money(data.open.value_cents));
  await expect(page.getByTestId('figure-expected')).toHaveText(
    money(data.open.expected_revenue_cents),
  );
  await expect(page.getByTestId('figure-won')).toHaveText(money(data.won_this_month.value_cents));
  await expect(page.getByTestId('figure-win-rate')).toHaveText(`${data.win_rate.percent}%`);
  const headline = page.getByRole('region', { name: 'Headline figures' });
  await expect(headline).toContainText(
    `${data.open.count} open deals, ${data.open.late_count} running late`,
  );
  await expect(headline).toContainText(
    `${data.win_rate.won} won of ${data.win_rate.closed} closed, last 12 months`,
  );
  const yearTotal = data.months.reduce((s, m) => s + m.won_value_cents, 0);
  await expect(headline).toContainText(`${money(yearTotal)} in 12 months`);
  // The sample data: 19 open deals, 3 of them late, 10 won and 6 lost in the last 12 months.
  expect(data.open.count).toBe(19);
  expect(data.open.late_count).toBe(3);
  expect(data.win_rate.won).toBe(10);

  const byStage = page.getByRole('region', { name: 'Open pipeline by stage' });
  for (const stage of data.by_stage) {
    const row = byStage.getByRole('row').filter({ hasText: new RegExp(`^${stage.stage}`, 'i') });
    await expect(row).toContainText(money(stage.value_cents));
    await expect(row).toContainText(money(stage.expected_revenue_cents));
  }
  await expect(byStage.locator('tfoot')).toContainText(money(data.open.value_cents));

  const funnel = page.getByRole('region', { name: 'Sales funnel' });
  for (const step of data.funnel) await expect(funnel).toContainText(short(step.value_cents));
  await expect(funnel).toContainText(`${data.funnel[0].count} deals`);

  const followUps = page.getByRole('region', { name: 'Follow-ups' });
  const overdue = data.follow_ups.filter((f) => f.follow_up_state === 'overdue').length;
  const upcoming = data.follow_ups.filter((f) => f.follow_up_state === 'upcoming').length;
  expect([overdue, upcoming]).toEqual([4, 6]);
  await expect(followUps).toContainText(`${overdue} overdue, ${upcoming} due in the next 7 days`);
  await expect(followUps.getByRole('checkbox')).toHaveCount(overdue + upcoming);
  // Each follow-up names its record, then its organization, as in mockup B.
  await expect(followUps.locator('.follow-up__record')).toHaveText(
    data.follow_ups.map(
      (f) => `${f.deal_name ?? f.contact_name}, ${f.organization_name ?? 'no organization'}`,
    ),
  );

  const recent = page.getByRole('list', { name: 'Recent activity' }).getByRole('listitem');
  await expect(recent).toHaveCount(10);
  await expect(recent.locator('.recent__text')).toHaveText(data.recent.map((r) => r.description));
});

test('winning a deal updates "Won this month" and the revenue chart', async ({ page, request }) => {
  const before = await figures(request);
  await page.goto('/deals');
  await page.getByRole('link', { name: 'Store rollout' }).click();
  await page
    .getByRole('group', { name: 'Stage' })
    .getByRole('button', { name: 'Move to Won' })
    .click();
  await expect(page.getByText('Moved to Won')).toBeVisible();

  await page
    .getByRole('navigation', { name: 'Sections' })
    .getByRole('link', { name: 'Dashboard' })
    .click();
  const won = before.won_this_month.value_cents + 7_200_000;
  await expect(page.getByTestId('figure-won')).toHaveText(money(won));
  await expect(page.getByRole('region', { name: 'Headline figures' })).toContainText(
    `${before.won_this_month.count + 1} deals in`,
  );
  // The chart labels this month's point with its revenue.
  await expect(page.locator('.headline__chart')).toContainText(money(won));
  await expect(page.getByTestId('figure-open')).toHaveText(
    money(before.open.value_cents - 7_200_000),
  );
  await expect(
    page.getByRole('list', { name: 'Recent activity' }).getByRole('listitem').first(),
  ).toContainText('Status changed from Lead to Customer');
});

test('a new follow-up appears in the list', async ({ page, request }) => {
  const contact = await idOf(request, 'contacts', 'Jonas Berg');
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const iso = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')}`;
  await page.goto(`/contacts/${contact}`);
  const form = page.locator('.activity-form');
  await form.getByText('Call', { exact: true }).click();
  await form.getByLabel('Description').fill('Call Jonas about the pilot');
  await form.getByLabel('Follow-up date (optional)').fill(iso);
  await form.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Activity logged')).toBeVisible();

  await page.goto('/');
  const row = page
    .getByRole('region', { name: 'Follow-ups' })
    .getByRole('listitem')
    .filter({ hasText: 'Call Jonas about the pilot' });
  await expect(row).toContainText('Due tomorrow');
  await expect(row.getByRole('link', { name: 'Jonas Berg' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Follow-ups' })).toContainText(
    '4 overdue, 7 due in the next 7 days',
  );
});
