// The settings in .env, read with Node's own loader, and the ones the tests must never see.
// Uses only Node's built-in modules, because it may run before `npm install` has.

import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = join(dirname(fileURLToPath(import.meta.url)), '..');

/** The settings that reach the team's data, accounts and model. The tests remove all five. */
export const TEAM_SETTINGS = [
  'DATABASE_URL',
  'SUPABASE_URL',
  'SUPABASE_PUBLISHABLE_KEY',
  'OPENROUTER_API_KEY',
  'OPENROUTER_MODEL',
];

/** Adds the settings in .env to this process's environment. A setting already set wins. */
export function loadEnvFile() {
  const file = join(root, '.env');
  if (existsSync(file)) process.loadEnvFile(file);
}

/** A copy of the environment without the team's settings or the test sign-in switch. */
export function withoutTeamSettings(env = process.env) {
  const copy = { ...env };
  for (const name of [...TEAM_SETTINGS, 'ACCOUNTABLE_TEST_SIGN_IN']) delete copy[name];
  return copy;
}
