import type { APIRequestContext, Locator, Page } from '@playwright/test';
import { expect } from './helpers';

export function dialog(page: Page): Locator {
  return page.getByRole('dialog');
}

/** Choose an option in a searchable picker by typing part of its name. */
export async function choose(page: Page, label: string, option: string) {
  await dialog(page).getByLabel(label, { exact: true }).click();
  const search = page.getByRole('combobox').last();
  await search.fill(option);
  await page
    .getByRole('option', { name: new RegExp(`^${option}`) })
    .first()
    .click();
}

/** The table's rows, as the text of their first cell. */
export async function firstColumn(table: Locator): Promise<string[]> {
  return table.locator('tbody tr td:first-child').allInnerTexts();
}

export function row(page: Page, name: string): Locator {
  return page.getByRole('row').filter({ has: page.getByRole('link', { name, exact: true }) });
}

export async function api<T>(request: APIRequestContext, path: string): Promise<T> {
  const response = await request.get(`/api${path}`);
  expect(response.ok()).toBeTruthy();
  return (await response.json()) as T;
}

export async function idOf(
  request: APIRequestContext,
  kind: 'organizations' | 'contacts' | 'deals',
  name: string,
): Promise<number> {
  const rows = await api<{ id: number; name: string }[]>(request, `/${kind}`);
  const found = rows.find((r) => r.name === name);
  if (!found) throw new Error(`No ${kind} named ${name}`);
  return found.id;
}

/** Today's date as the app shows it: "Dec 16, 2026". */
export function todayLabel(): string {
  return new Date().toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

/** Wait until the table's first column reads exactly these names, in order. */
export async function expectRows(table: Locator, names: string[]) {
  await expect(table.locator('tbody tr td:first-child')).toHaveText(names);
}

/** Wait until the table's first row starts with this name. */
export async function expectFirstRow(table: Locator, name: string) {
  await expect(table.locator('tbody tr td:first-child').first()).toHaveText(name);
}
