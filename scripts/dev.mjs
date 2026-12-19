// `npm run dev`: installs what's missing, starts the backend and the frontend, and opens the
// dashboard. Ctrl+C stops both. Uses only Node's built-in modules, because it may run before
// `npm install` has.
//
// It reads .env, and needs SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY for sign-in. With `--test`
// (`npm run dev:test`), it uses the test sign-in on data/accountable.db instead, whatever .env
// says, and never reaches Supabase.

import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { request } from 'node:http';
import { join } from 'node:path';
import { loadEnvFile, root, withoutTeamSettings } from './env.mjs';

const isWindows = process.platform === 'win32';
const testSignIn = process.argv.includes('--test');
const MISSING_SETTINGS =
  'Sign-in needs SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY in .env. To try Accountable without them, run npm run dev:test.';

function say(message) {
  console.log(`[accountable] ${message}`);
}

/** The backend's settings: from .env, or the test sign-in's with `--test`. */
function settings() {
  if (testSignIn) return { ...withoutTeamSettings(), ACCOUNTABLE_TEST_SIGN_IN: '1' };
  loadEnvFile();
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_PUBLISHABLE_KEY) {
    say(MISSING_SETTINGS);
    process.exit(1);
  }
  const fromEnv = { ...process.env };
  delete fromEnv.ACCOUNTABLE_TEST_SIGN_IN;
  return fromEnv;
}

const apiPort = Number(process.env.ACCOUNTABLE_API_PORT ?? 8000);
const webPort = Number(process.env.ACCOUNTABLE_WEB_PORT ?? 5173);
const env = {
  ...settings(),
  ACCOUNTABLE_API_PORT: String(apiPort),
  ACCOUNTABLE_WEB_PORT: String(webPort),
};

function runOnce(command, why) {
  say(why);
  const result = spawnSync(command, { cwd: root, env, stdio: 'inherit', shell: true });
  if (result.status !== 0) {
    say(`"${command}" failed. Check your internet connection and try again.`);
    process.exit(result.status ?? 1);
  }
}

if (!existsSync(join(root, 'node_modules')))
  runOnce('npm install', "Installing the app's npm packages (first run only)...");
if (!existsSync(join(root, '.venv')))
  runOnce('uv sync', "Installing the app's Python packages (first run only)...");

const children = [];
let stopping = false;

function start(name, command) {
  // On Mac and Linux each child leads its own process group, so the whole group can be stopped.
  const child = spawn(command, {
    cwd: root,
    env,
    stdio: 'inherit',
    shell: true,
    detached: !isWindows,
  });
  child.on('exit', (code) => {
    if (!stopping) {
      say(`The ${name} stopped (exit code ${code}). Stopping everything.`);
      stopAll(code ?? 1);
    }
  });
  children.push(child);
  return child;
}

function killTree(child) {
  if (child.exitCode !== null || child.pid === undefined) return;
  if (isWindows) {
    spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
  } else {
    try {
      process.kill(-child.pid, 'SIGTERM');
    } catch {
      // Already gone.
    }
  }
}

function stopAll(code = 0) {
  if (stopping) return;
  stopping = true;
  say('Stopping the servers...');
  for (const child of children) killTree(child);
  setTimeout(() => process.exit(code), 300);
}

process.on('SIGINT', () => stopAll(0));
process.on('SIGTERM', () => stopAll(0));
process.on('SIGHUP', () => stopAll(0));

function isUp(url) {
  return new Promise((resolve) => {
    const req = request(url, { method: 'GET', timeout: 1000 }, (res) => {
      res.resume();
      resolve(res.statusCode !== undefined && res.statusCode < 500);
    });
    req.on('error', () => resolve(false));
    req.on('timeout', () => {
      req.destroy();
      resolve(false);
    });
    req.end();
  });
}

async function waitFor(url, seconds) {
  const until = Date.now() + seconds * 1000;
  while (Date.now() < until && !stopping) {
    if (await isUp(url)) return true;
    await new Promise((r) => setTimeout(r, 300));
  }
  return false;
}

function openBrowser(url) {
  if (process.env.ACCOUNTABLE_NO_BROWSER === '1') return;
  const command = isWindows
    ? `start "" "${url}"`
    : process.platform === 'darwin'
      ? `open "${url}"`
      : `xdg-open "${url}"`;
  spawn(command, { shell: true, stdio: 'ignore', detached: true }).unref();
}

if (testSignIn)
  say('Test sign-in: alex@tester.example or sam@tester.example, password test-sign-in.');
say(
  `Starting the backend on http://127.0.0.1:${apiPort} and the app on http://localhost:${webPort}`,
);
start('backend', `uv run uvicorn backend.main:app --host 127.0.0.1 --port ${apiPort}`);
start('frontend', 'npm run dev --workspace frontend');

const dashboard = `http://localhost:${webPort}/`;
const apiReady = await waitFor(`http://127.0.0.1:${apiPort}/api/health`, 120);
const webReady = apiReady && (await waitFor(dashboard, 60));
if (webReady) {
  say(`Accountable is running at ${dashboard}  Press Ctrl+C to stop.`);
  openBrowser(dashboard);
} else if (!stopping) {
  say("The servers didn't start in time. Stopping.");
  stopAll(1);
}
