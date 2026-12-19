import { dialog } from './crm';
import { expect, heading, signInAs, test } from './helpers';

test('a record names who added it and who last changed it', async ({ page, browser, baseURL }) => {
  // Alex adds an organization.
  await page.goto('/organizations');
  await page.getByRole('button', { name: 'New organization' }).click();
  await dialog(page).getByLabel('Name', { exact: true }).fill('Ridgeway Dental');
  await dialog(page).getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Organization saved')).toBeVisible();
  await page.getByRole('link', { name: 'Ridgeway Dental', exact: true }).click();
  await expect(heading(page)).toHaveText('Ridgeway Dental');
  await expect(page.getByText(/^Added by Alex Tester on \w{3} \d{1,2}, \d{4}$/)).toBeVisible();

  // Sam changes it, in a browser of their own.
  const samsBrowser = await browser.newContext({ baseURL });
  const sams = await samsBrowser.newPage();
  await signInAs(sams, 'sam');
  await sams.goto(new URL(page.url()).pathname);
  await expect(heading(sams)).toHaveText('Ridgeway Dental');
  await sams.getByRole('button', { name: 'Edit' }).click();
  await dialog(sams).getByLabel('Industry').fill('Healthcare');
  await dialog(sams).getByRole('button', { name: 'Save' }).click();
  await expect(sams.getByText('Organization saved')).toBeVisible();
  const both =
    /^Added by Alex Tester on .+\. Last changed by Sam Tester (just now|\d+ minutes? ago)$/;
  await expect(sams.getByText(both)).toBeVisible();
  await samsBrowser.close();

  // Alex sees Sam's change once the page loads again.
  await page.reload();
  await expect(page.getByText(both)).toBeVisible();
});

test('a record from the sample data says so', async ({ page }) => {
  await page.goto('/organizations/1');
  await expect(heading(page)).toHaveText('Harbour Logistics');
  await expect(page.getByText(/^Added with the sample data on /)).toBeVisible();

  await page.goto('/');
  const recent = page.getByRole('list', { name: 'Recent activity' }).getByRole('listitem');
  await expect(recent.first()).toContainText('Sample data,');
});
