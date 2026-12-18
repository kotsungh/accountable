import type { Page } from '@playwright/test';
import { dialog } from './crm';
import { expect, test } from './helpers';

function isoDaysFromToday(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

/** Log an activity with the form at the top of the timeline. */
export async function logActivity(
  page: Page,
  kind: string,
  description: string,
  followUp?: string,
) {
  const form = page.locator('.activity-form').first();
  await form.getByText(kind, { exact: true }).click();
  await form.getByLabel('Description').fill(description);
  if (followUp) await form.getByLabel('Follow-up date (optional)').fill(followUp);
  await form.getByRole('button', { name: 'Save' }).click();
  await expect(
    page.getByRole('list', { name: 'Timeline' }).getByRole('listitem').first(),
  ).toContainText(description);
}

const timelineTexts = (page: Page) =>
  page.getByRole('list', { name: 'Timeline' }).locator('.timeline__text');

test('a note, call, email and meeting, each with a follow-up, logged on a contact and on a deal, appear newest first', async ({
  page,
}) => {
  const kinds = ['Note', 'Call', 'Email', 'Meeting'];
  await page.goto('/contacts');
  await page.getByRole('link', { name: 'Hannah Whitfield' }).click();
  for (const [i, kind] of kinds.entries())
    await logActivity(page, kind, `Contact ${kind.toLowerCase()}`, isoDaysFromToday(i - 1));
  await expect(timelineTexts(page).first()).toHaveText('Contact meeting');
  expect((await timelineTexts(page).allInnerTexts()).slice(0, 4)).toEqual([
    'Contact meeting',
    'Contact email',
    'Contact call',
    'Contact note',
  ]);
  const note = page.getByRole('listitem').filter({ hasText: 'Contact note' });
  await expect(note.getByText('Overdue')).toBeVisible();
  await expect(
    page.getByRole('listitem').filter({ hasText: 'Contact call' }).getByText('Upcoming'),
  ).toBeVisible();

  await page.goto('/deals');
  await page.getByRole('link', { name: 'Route planning pilot' }).click();
  for (const [i, kind] of kinds.entries())
    await logActivity(page, kind, `Deal ${kind.toLowerCase()}`, isoDaysFromToday(i + 1));
  await page.reload();
  await expect(timelineTexts(page).first()).toHaveText('Deal meeting');
  expect((await timelineTexts(page).allInnerTexts()).slice(0, 4)).toEqual([
    'Deal meeting',
    'Deal email',
    'Deal call',
    'Deal note',
  ]);
});

test('logged entries can be edited, deleted and marked done; entries Accountable wrote have no actions', async ({
  page,
}) => {
  await page.goto('/deals');
  await page.getByRole('link', { name: 'Store rollout' }).click();
  await logActivity(page, 'Call', 'Call about the pilot', isoDaysFromToday(2));
  const entry = page.getByRole('listitem').filter({ hasText: 'Call about the pilot' });

  await entry.getByRole('button', { name: 'Mark done: Call about the pilot' }).click();
  await expect(entry.getByText('Done', { exact: true })).toBeVisible();
  await expect(entry.getByRole('button', { name: /Mark done/ })).toHaveCount(0);

  await entry.getByRole('button', { name: 'Edit activity: Call about the pilot' }).click();
  await dialog(page).getByLabel('Description').fill('Call about the pilot and the price');
  await dialog(page).getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Activity saved')).toBeVisible();
  const edited = page
    .getByRole('listitem')
    .filter({ hasText: 'Call about the pilot and the price' });
  await expect(edited).toBeVisible();

  await edited.getByRole('button', { name: /Delete activity/ }).click();
  await expect(dialog(page)).toContainText('Delete "Call about the pilot and the price"?');
  await dialog(page).getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByRole('listitem').filter({ hasText: 'Call about the pilot' })).toHaveCount(
    0,
  );

  const written = page
    .getByRole('listitem')
    .filter({ hasText: 'Moved from Proposal to Negotiation' });
  await expect(written).toBeVisible();
  await expect(written.getByRole('button')).toHaveCount(0);
});

test('follow-ups show on the dashboard as overdue or upcoming, and leave it when marked done there or in a timeline', async ({
  page,
}) => {
  await page.goto('/contacts');
  await page.getByRole('link', { name: 'Amara Obi' }).click();
  await logActivity(page, 'Email', 'Overdue email to Amara', isoDaysFromToday(-2));
  await logActivity(page, 'Meeting', 'Upcoming meeting with Amara', isoDaysFromToday(3));
  await logActivity(page, 'Note', 'Far-off note for Amara', isoDaysFromToday(20));

  await page.goto('/');
  const followUps = page.getByRole('region', { name: 'Follow-ups' });
  const overdue = followUps.getByRole('region', { name: /Overdue/ });
  const upcoming = followUps.getByRole('region', { name: /Due in the next 7 days/ });
  await expect(overdue).toContainText('Overdue email to Amara');
  await expect(
    overdue.getByRole('listitem').filter({ hasText: 'Overdue email to Amara' }),
  ).toContainText('2 days overdue');
  await expect(upcoming).toContainText('Upcoming meeting with Amara');
  await expect(followUps).not.toContainText('Far-off note for Amara');

  // Marked done on the dashboard.
  await followUps.getByRole('checkbox', { name: 'Mark done: Overdue email to Amara' }).click();
  await expect(page.getByText('Follow-up marked done')).toBeVisible();
  await expect(followUps).not.toContainText('Overdue email to Amara');

  // Marked done in a timeline.
  await page.goto('/contacts');
  await page.getByRole('link', { name: 'Amara Obi' }).click();
  await page.getByRole('button', { name: 'Mark done: Upcoming meeting with Amara' }).click();
  await expect(
    page
      .getByRole('listitem')
      .filter({ hasText: 'Upcoming meeting with Amara' })
      .getByText('Done', { exact: true }),
  ).toBeVisible();
  await page.goto('/');
  await expect(page.getByRole('region', { name: 'Follow-ups' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Follow-ups' })).not.toContainText(
    'Upcoming meeting with Amara',
  );
  await expect(page.getByRole('region', { name: 'Follow-ups' })).toContainText(
    '4 overdue, 6 due in the next 7 days',
  );
});
