// `npm run check`: formatting, linting, types, secrets and every test suite. Runs every step
// even when an earlier one fails. `npm run check:quick` (`--quick`) leaves out the
// end-to-end tests.

import { endToEndSuite, runSteps, unitTestSuites } from './steps.mjs';

const quick = process.argv.includes('--quick');

const gitleaks = {
  program: 'gitleaks',
  installHint:
    'Install it from https://github.com/gitleaks/gitleaks (Windows: winget install Gitleaks.Gitleaks, Mac: brew install gitleaks), then open a new terminal.',
};

const staticChecks = [
  {
    name: 'Frontend formatting (Prettier)',
    command: 'prettier --check frontend e2e scripts .claude/hooks *.js',
  },
  { name: 'Frontend lint (ESLint)', command: 'eslint .' },
  { name: 'Frontend types (tsc)', command: 'npm run typecheck --workspace frontend' },
  { name: 'Backend formatting (ruff format)', command: 'uv run ruff format --check backend' },
  { name: 'Backend lint (ruff check)', command: 'uv run ruff check backend' },
  { name: 'Backend types (ty)', command: 'uv run ty check' },
  {
    name: 'Secrets (gitleaks)',
    command:
      'gitleaks git --log-opts=--all --redact --no-banner && gitleaks dir . --redact --no-banner',
    requires: gitleaks,
  },
];

runSteps([...staticChecks, ...unitTestSuites, ...(quick ? [] : [endToEndSuite])]);
