// Runs a list of steps, each a shell command, even when an earlier one fails, then prints a
// summary. Exits with 1 if any step failed, so a failure is never hidden.
// Every step runs without the team's settings, so no check or test can reach Supabase.
// Uses only Node's built-in modules.

import { spawnSync } from 'node:child_process';
import { root, withoutTeamSettings } from './env.mjs';

export const unitTestSuites = [
  { name: 'Frontend unit tests (Vitest, coverage)', command: 'npm run test:frontend' },
  { name: 'Backend unit tests (pytest, coverage)', command: 'npm run test:backend' },
];

export const endToEndSuite = { name: 'End-to-end tests (Playwright)', command: 'npm run test:e2e' };

function say(message) {
  console.log(`[accountable] ${message}`);
}

function isInstalled(program) {
  return spawnSync(program, ['version'], { stdio: 'ignore', shell: true }).status === 0;
}

function runStep(step) {
  say(`Running ${step.name}...`);
  if (step.requires && !isInstalled(step.requires.program)) {
    say(`${step.requires.program} isn't installed. ${step.requires.installHint}`);
    return { ...step, passed: false, seconds: '0.0', status: 'not installed' };
  }
  const started = Date.now();
  const result = spawnSync(step.command, {
    cwd: root,
    env: withoutTeamSettings(),
    stdio: 'inherit',
    shell: true,
  });
  const seconds = ((Date.now() - started) / 1000).toFixed(1);
  if (result.error) say(`Could not start "${step.command}": ${result.error.message}`);
  return { ...step, passed: result.status === 0, seconds, status: result.status ?? result.signal };
}

function summarize(results) {
  console.log('');
  say('Summary:');
  for (const r of results) {
    const detail = r.passed ? '' : `, exit ${r.status}`;
    say(`  ${r.passed ? 'PASS' : 'FAIL'}  ${r.name}  (${r.seconds}s${detail})`);
  }
}

export function runSteps(steps) {
  const results = steps.map(runStep);
  summarize(results);
  const failed = results.filter((r) => !r.passed);
  if (failed.length > 0) {
    say(`${failed.length} of ${results.length} steps failed.`);
    process.exit(1);
  }
  say(`All ${results.length} steps passed.`);
}
