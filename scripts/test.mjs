// `npm test`: runs every test suite (Vitest, pytest, Playwright), even when an earlier one
// fails, then prints a summary. Exits with 1 if any suite failed, so a failure is never hidden.
// Uses only Node's built-in modules.

import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const suites = [
  { name: 'Frontend unit tests (Vitest)', command: 'npm run test:frontend' },
  { name: 'Backend unit tests (pytest)', command: 'npm run test:backend' },
  { name: 'End-to-end tests (Playwright)', command: 'npm run test:e2e' },
];

function say(message) {
  console.log(`[accountable] ${message}`);
}

const results = [];
for (const suite of suites) {
  say(`Running ${suite.name}...`);
  const started = Date.now();
  const result = spawnSync(suite.command, { cwd: root, stdio: 'inherit', shell: true });
  const seconds = ((Date.now() - started) / 1000).toFixed(1);
  const passed = result.status === 0;
  if (result.error) say(`Could not start "${suite.command}": ${result.error.message}`);
  results.push({ ...suite, passed, seconds, status: result.status ?? result.signal });
}

console.log('');
say('Summary:');
for (const r of results) {
  say(`  ${r.passed ? 'PASS' : 'FAIL'}  ${r.name}  (${r.seconds}s${r.passed ? '' : `, exit ${r.status}`})`);
}

const failed = results.filter((r) => !r.passed);
if (failed.length > 0) {
  say(`${failed.length} of ${results.length} suites failed.`);
  process.exit(1);
}
say(`All ${results.length} suites passed.`);
