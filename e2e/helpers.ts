import {
  test as base,
  expect,
  type APIRequestContext,
  type Locator,
  type Page,
} from '@playwright/test';

/** The test sign-in's two invented people. Their password is written in the repo on purpose. */
export const people = {
  alex: { email: 'alex@tester.example', name: 'Alex Tester' },
  sam: { email: 'sam@tester.example', name: 'Sam Tester' },
} as const;
export type Person = keyof typeof people;
export const TEST_PASSWORD = 'test-sign-in';

/** Where the browser keeps its session: SESSION_STORAGE_KEY in frontend/src/auth/session.ts. */
const SESSION_STORAGE_KEY = 'accountable.session';

/** A session from the test sign-in, as Supabase Auth would answer a sign-in. */
async function sessionFor(request: APIRequestContext, who: Person) {
  const response = await request.post('/api/test-sign-in/auth/v1/token?grant_type=password', {
    data: { email: people[who].email, password: TEST_PASSWORD },
  });
  expect(response.ok(), await response.text()).toBeTruthy();
  return (await response.json()) as { access_token: string };
}

/**
 * Signs the page in as Alex or Sam, as an earlier visit would have: the session is put where
 * the browser keeps it before the next page loads. It's put there once per tab, so signing out
 * stays signed out.
 */
export async function signInAs(page: Page, who: Person) {
  const session = await sessionFor(page.request, who);
  await page.addInitScript(
    ({ key, value, who }) => {
      const marker = `e2e-signed-in-as-${who}`;
      if (sessionStorage.getItem(marker)) return;
      localStorage.setItem(key, value);
      sessionStorage.setItem(marker, '1');
    },
    { key: SESSION_STORAGE_KEY, value: JSON.stringify(session), who },
  );
}

/** Replace every record with the sample data, or the large data set. Exists only in test mode. */
export async function resetData(request: APIRequestContext, size: 'small' | 'large' = 'small') {
  const response = await request.post(`/api/test/reset?size=${size}`);
  expect(response.ok(), await response.text()).toBeTruthy();
}

function isLocal(url: string): boolean {
  if (url.startsWith('data:') || url.startsWith('blob:') || url.startsWith('about:')) return true;
  const { hostname } = new URL(url);
  return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]';
}

type Fixtures = {
  /** Requests that left the computer. Every test fails if there are any. */
  externalRequests: string[];
  consoleErrors: string[];
};

/**
 * Every test starts from the sample data, signed in as Alex Tester, and fails if the browser
 * logs a console error or makes a request that leaves the computer. `request` is signed in too.
 */
export const test = base.extend<Fixtures>({
  request: async ({ playwright, baseURL }, use) => {
    const signedOut = await playwright.request.newContext({ baseURL });
    const { access_token } = await sessionFor(signedOut, 'alex');
    await signedOut.dispose();
    const request = await playwright.request.newContext({
      baseURL,
      extraHTTPHeaders: { Authorization: `Bearer ${access_token}` },
    });
    await use(request);
    await request.dispose();
  },
  page: async ({ page, request }, use) => {
    await resetData(request);
    await signInAs(page, 'alex');
    await use(page);
  },
  consoleErrors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on('console', (message) => {
        if (message.type() === 'error')
          errors.push(`${message.text()} (${message.location().url})`);
      });
      page.on('pageerror', (error) => errors.push(error.message));
      await use(errors);
      expect(errors, 'Console errors').toEqual([]);
    },
    { auto: true },
  ],
  externalRequests: [
    async ({ page }, use) => {
      const external: string[] = [];
      page.on('request', (request) => {
        if (!isLocal(request.url())) external.push(request.url());
      });
      await use(external);
      expect(external, 'Requests that left the computer').toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

/** The page's main heading. */
export function heading(page: Page): Locator {
  return page.locator('#page-heading');
}

/**
 * Nothing on the page is wider than its box: the page doesn't scroll sideways, and no panel's
 * content runs past its edge or scrolls sideways inside it, such as a table or a card's figures.
 * The pipeline's board, which may scroll sideways beside the Copilot's panel, isn't a panel.
 */
export async function expectNothingSpillsSideways(page: Page, where: string) {
  const spills = await page.evaluate(() => {
    const page = document.documentElement.scrollWidth - document.documentElement.clientWidth;
    const panels = [...document.querySelectorAll<HTMLElement>('.panel')]
      .map((panel) => ({
        title: panel.querySelector('h2, h3')?.textContent?.trim() || 'a panel',
        by: panel.scrollWidth - panel.clientWidth,
      }))
      .filter((panel) => panel.by > 0);
    return { page, panels };
  });
  expect(spills.page, `${where} scrolls sideways`).toBeLessThanOrEqual(0);
  expect(spills.panels, `${where}: content runs past a panel's edge`).toEqual([]);
}

/**
 * Drag with the mouse in small steps, as dnd-kit needs: it starts a drag only after the pointer
 * moves 5 pixels, and it measures the drop target as the pointer moves.
 */
export async function drag(
  page: Page,
  from: Locator,
  to: Locator,
  where: 'top' | 'middle' | 'bottom' = 'middle',
) {
  await from.scrollIntoViewIfNeeded();
  const start = await from.boundingBox();
  if (!start) throw new Error('The card to drag is not visible');
  const startX = start.x + start.width / 2;
  const startY = start.y + Math.min(20, start.height / 2);
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  // Past the 5-pixel start distance, in small steps.
  for (let i = 1; i <= 4; i++) await page.mouse.move(startX + i * 3, startY + i * 3);
  // Measure the target once the drag has started. A column is measured again before the drop,
  // because dnd-kit scrolls the page when the card nears the window's edge. A card isn't: cards
  // slide aside as the dragged card comes near, and the pointer would chase them.
  const isColumn = ((await to.getAttribute('data-testid')) ?? '').startsWith('column-');
  const target = async () => {
    const box = await to.boundingBox();
    if (!box) throw new Error('The drop target is not visible');
    const y =
      where === 'top'
        ? box.y + 6
        : where === 'bottom'
          ? box.y + box.height - 10
          : box.y + box.height / 2;
    return { x: box.x + box.width / 2, y };
  };
  await page.waitForTimeout(50);
  let end = await target();
  await page.mouse.move(end.x, end.y, { steps: 20 });
  await page.waitForTimeout(100);
  if (isColumn) end = await target();
  await page.mouse.move(end.x, end.y + (where === 'top' ? -1 : 1), { steps: 2 });
  await page.waitForTimeout(150);
  await page.mouse.up();
  // For 50 ms after a drop, dnd-kit swallows clicks on the page (so the drop doesn't also count as
  // a click). Wait it out, or a click straight after, such as Skip in the lost reason dialog, is lost.
  await page.waitForTimeout(100);
  // The dragged copy then glides into the card's place for 250 ms, over the card. A drag started
  // before it's gone would grab the copy, which can't be dragged, and nothing would move.
  await expect(page.locator('.card--overlay')).toHaveCount(0);
}
