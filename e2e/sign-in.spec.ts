import type { Browser, Page } from '@playwright/test';
import { idOf } from './crm';
import { TEST_PASSWORD, expect, heading, people, resetData, test } from './helpers';

/** A browser that has never signed in, failing the test on any console error. */
async function signedOutPage(browser: Browser, baseURL: string | undefined) {
  const context = await browser.newContext({ baseURL });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    // The sign-in service answers a wrong password with a 400, which the browser logs.
    if (message.type() === 'error' && !message.text().includes('400')) errors.push(message.text());
  });
  return { page, errors, close: () => context.close() };
}

async function signIn(page: Page, password: string) {
  await page.getByLabel('Email').fill(people.alex.email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
}

test("signed out, a deal's address shows the sign-in screen, then the deal once signed in", async ({
  browser,
  baseURL,
  request,
}) => {
  await resetData(request);
  const dealId = await idOf(request, 'deals', 'Store rollout');
  const { page, errors, close } = await signedOutPage(browser, baseURL);
  await page.goto(`/deals/${dealId}`);
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
  await expect(page.getByLabel('Email')).toBeFocused();

  await signIn(page, TEST_PASSWORD);
  await expect(heading(page)).toHaveText('Store rollout');
  await expect(page).toHaveURL(new RegExp(`/deals/${dealId}$`));
  expect(errors).toEqual([]);
  await close();
});

test('a wrong password says so, and keeps the email', async ({ browser, baseURL }) => {
  const { page, close } = await signedOutPage(browser, baseURL);
  await page.goto('/');
  await signIn(page, 'not-the-password');
  await expect(page.getByRole('alert')).toHaveText(
    "That email and password don't match an account.",
  );
  await expect(page.getByLabel('Email')).toHaveValue(people.alex.email);
  await expect(page.getByLabel('Password')).toHaveValue('');
  await expect(page.getByLabel('Password')).toBeFocused();
  await close();
});
