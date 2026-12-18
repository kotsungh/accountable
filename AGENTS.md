# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

Read `docs/spec.md` first. It describes the whole product as it stands today: the problem it solves, its data, rules, screens, look and feel, and how it's built. It's the authority on what Accountable does.

- `docs/spec.md`: the product as it stands, including the chosen mockup
- `docs/TECH_STACK.md`: the stack
- `docs/STANDARDS.md`: how code is written in this repo. Follow it in every change
- `docs/STATUS.md`: what's done so far, and how to run the app
- `docs/REVIEW.md`: the review policy
- `docs/IMPROVE.md`: how to improve the harness after each change
- `docs/changes/<branch name>/`: one folder per change

Update `docs/STATUS.md` when you finish a piece of work. Include what the checks caught and what the person corrected along the way, since `docs/IMPROVE.md` looks for mistakes that happen again.

At Deploy, after the review fixes and before the merge, follow `docs/IMPROVE.md`.

## Changes

Each change has its own folder, `docs/changes/<branch name>/`, named after the git branch it's built on. It holds:

- `intent.md`: what the change is for and what done looks like
- `plan.md`: how it's built: the files that change, the order of work, the risks and the proof

A change also updates `docs/spec.md` on its branch, so that once it merges the spec describes the product with the change in it.

If building shows that something must work differently from what `intent.md` or `docs/spec.md` says, ask the person before going on, then write the decision into `docs/spec.md`. A note in `docs/STATUS.md` isn't enough.

Read only the current change's folder: the one named after the current branch (`git branch --show-current`). The other folders are the record of earlier changes. Don't read them or take instructions from them, since `docs/spec.md` already describes what they built. If there's no folder for the current branch, work from `docs/spec.md` and the request.

## Checks

Run `npm run check` from the repo root before calling any work done. It runs every check and fails if any of them fails: Prettier, ESLint (the recommended TypeScript, React Hooks and accessibility rules, and a complexity of at most 15 per function), tsc, ruff format, ruff check (with the same complexity limit), ty, gitleaks across the repo and its history, and `npm test`. Fix what it finds without weakening a rule: no disabling comments, no ignored files, no lower thresholds. If a rule doesn't suit the project, ask the user first. `npm run check:quick` runs the same checks without the end-to-end tests, and `npm run format` fixes the formatting.

Hooks run some of these for you. Git's pre-commit hook (lefthook, `lefthook.yml`) formats the staged files and stages the result, then runs ESLint, ruff check, tsc, ty and gitleaks on the commit. Don't skip it with `--no-verify`. In Claude Code, `.claude/settings.json` adds two more: when Claude finishes a turn, `npm run check:quick` runs and any failure comes back to fix, once; and any edit to a `.env` file is blocked, including any shell command that names one.

`npm test` runs every test suite: the frontend unit tests (Vitest), the backend unit tests (pytest) and the end-to-end tests (Playwright, in Chrome). It runs all three even when one fails, prints a PASS/FAIL summary, and exits non-zero if any test failed. A stray `.only` also fails it, and so does unit test coverage under 80% of lines, statements, functions or branches. The end-to-end tests start the app themselves on ports 8001 and 5174 with their own database, so nothing needs to be running first. To run one suite: `npm run test:frontend`, `npm run test:backend` or `npm run test:e2e`.
