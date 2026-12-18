// Stop hook: runs `npm run check:quick` when Claude finishes a turn. If a check fails, it blocks
// the stop and sends the failing steps' output back to Claude to fix. It blocks only once: on
// the next stop Claude Code sets stop_hook_active, and then the hook lets Claude stop, so it
// can't loop forever.

import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

// Hook output past about 10,000 characters is cut, so the report stays under that.
const MAX_REPORT_CHARS = 9000;
const STEP_START = '[accountable] Running ';
const SUMMARY = '[accountable] Summary:';
const FAILED_STEP = /^\[accountable\] {3}FAIL {2}(.+?) {2}\(/;
const COLOUR_CODE = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, 'g');

const input = JSON.parse(readFileSync(0, 'utf8') || '{}');
if (input.stop_hook_active) process.exit(0);

const run = spawnSync('npm run check:quick 2>&1', {
  cwd: process.env.CLAUDE_PROJECT_DIR ?? process.cwd(),
  shell: true,
  encoding: 'utf8',
  maxBuffer: 64 * 1024 * 1024,
  env: { ...process.env, NO_COLOR: '1', FORCE_COLOR: '0' },
});
if (run.status === 0) process.exit(0);

const output = run.error ? run.error.message : run.stdout.replace(COLOUR_CODE, '');
console.log(JSON.stringify({ decision: 'block', reason: failureReport(output) }));

// The output of each failing step, each cut to its last lines when the whole is too long.
function failureReport(output) {
  const lines = output.split(/\r?\n/);
  const failed = lines.map((line) => line.match(FAILED_STEP)?.[1]).filter(Boolean);
  const sections = failed.map((name) => sectionOf(lines, name));
  const body = sections.length > 0 ? sections : [output];
  const share = Math.floor(MAX_REPORT_CHARS / body.length);
  return [
    `npm run check:quick failed${failed.length ? `: ${failed.join(', ')}` : ''}.`,
    'Fix what it found without weakening any rule, then run it again.',
    ...body.map((text) => lastChars(text.trim(), share)),
  ].join('\n\n');
}

function sectionOf(lines, name) {
  const start = lines.indexOf(`${STEP_START}${name}...`);
  const length = lines
    .slice(start + 1)
    .findIndex((line) => line.startsWith(STEP_START) || line === SUMMARY);
  return lines.slice(start, length < 0 ? undefined : start + 1 + length).join('\n');
}

function lastChars(text, limit) {
  return text.length <= limit ? text : `...\n${text.slice(text.length - limit)}`;
}
