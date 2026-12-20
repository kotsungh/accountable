import { defineConfig } from '@playwright/test';
import { rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const apiPort = Number(process.env.ACCOUNTABLE_E2E_API_PORT ?? 8001);
const webPort = Number(process.env.ACCOUNTABLE_E2E_WEB_PORT ?? 5174);
const databaseFile = join(root, 'tmp', 'e2e', 'accountable.db');

// A fresh database for each run. Workers load this file too, and must leave the database alone.
if (!process.env.TEST_WORKER_INDEX) {
  for (const suffix of ['', '-wal', '-shm']) rmSync(databaseFile + suffix, { force: true });
}

// The servers get this process's environment. Without the team's settings, nothing the tests
// start can reach Supabase or OpenRouter: the backend signs people in itself (the test sign-in),
// and the test Copilot stands in for the model.
for (const name of [
  'DATABASE_URL',
  'SUPABASE_URL',
  'SUPABASE_PUBLISHABLE_KEY',
  'OPENROUTER_API_KEY',
  'OPENROUTER_MODEL',
]) {
  delete process.env[name];
}

export default defineConfig({
  testDir: '.',
  outputDir: join(root, 'test-results'),
  workers: 1,
  fullyParallel: false,
  // A stray `.only` fails the run, so `npm test` never quietly skips tests.
  forbidOnly: true,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [['list'], ['html', { outputFolder: join(root, 'playwright-report'), open: 'never' }]],
  use: {
    channel: 'chrome',
    // Headless Chrome hides scrollbars, which gives each page 15 more pixels than a person's
    // Chrome window has. Showing them keeps the layout checks honest.
    launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] },
    baseURL: `http://localhost:${webPort}`,
    viewport: { width: 1280, height: 900 },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    timezoneId: Intl.DateTimeFormat().resolvedOptions().timeZone,
  },
  webServer: [
    {
      command: `uv run uvicorn backend.main:app --host 127.0.0.1 --port ${apiPort}`,
      cwd: root,
      url: `http://127.0.0.1:${apiPort}/api/health`,
      reuseExistingServer: false,
      timeout: 120_000,
      env: {
        DATABASE_URL: `sqlite:///${databaseFile.replace(/\\/g, '/')}`,
        ACCOUNTABLE_TEST_MODE: '1',
        ACCOUNTABLE_TEST_SIGN_IN: '1',
      },
    },
    {
      command: 'npm run dev --workspace frontend',
      cwd: root,
      url: `http://localhost:${webPort}/`,
      reuseExistingServer: false,
      timeout: 120_000,
      env: {
        ACCOUNTABLE_API_PORT: String(apiPort),
        ACCOUNTABLE_WEB_PORT: String(webPort),
      },
    },
  ],
});
