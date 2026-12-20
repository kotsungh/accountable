# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

The spec describes the whole product as it stands today, and it's the authority on what Accountable does. It's split by area of the product:

- `docs/spec.md` is a short summary of the whole product: the problem it solves, who uses it, what it always does, what's in it and what isn't yet. It ends with an index of the area files.
- `docs/specs/<area>.md` holds the detail, one file per area: each area's decisions, data, rules, screens and API, such as `docs/specs/deals.md`, and the files every area shares, such as the layout, the look and feel (with the chosen mockup), how it's built, the sample data and the tests.

Read `docs/spec.md` first. Then read only the area files the current change touches, as its index lists them. Don't read the others unless the change turns out to touch them too.

- `docs/spec.md`: the summary of the product, and the index of the area files
- `docs/specs/`: the detail of each area, including the chosen mockup in `look-and-feel.md`
- `docs/TECH_STACK.md`: the stack
- `docs/STANDARDS.md`: how code is written in this repo. Follow it in every change
- `docs/STATUS.md`: what's done so far, and how to run the app
- `docs/REVIEW.md`: the review policy
- `docs/IMPROVE.md`: how to improve the harness after each change
- `docs/changes/<branch name>/`: one folder per change

Update `docs/STATUS.md` when you finish a piece of work, and each phase of a plan counts as one: write the change's section, or add to it, before the phase's commit. Include what the checks caught and what the person corrected along the way, since `docs/IMPROVE.md` looks for mistakes that happen again. Nobody can recover them later.

At Deploy, after the review fixes and before the merge, follow `docs/IMPROVE.md`.

## Changes

Each change has its own folder, `docs/changes/<branch name>/`, named after the git branch it's built on. It holds:

- `intent.md`: what the change is for and what done looks like
- `plan.md`: how it's built: the files that change, the order of work, the risks and the proof

A change also keeps every spec file it affects up to date, in the same change and on its branch, so that once it merges the spec describes the product with the change in it:

- each area file in `docs/specs/` whose area the change touches;
- `docs/spec.md` when the summary changes, such as what's in the product, what isn't yet or what it always does;
- a new area gets a new file in `docs/specs/` and a line in the index in `docs/spec.md`.

Before calling the build done and moving to Test, go through `plan.md` item by item: every file under "Files that change" exists or has changed, every item under "Proof" has its test, and every phase is built. A Proof item that names several cases, such as "every error message" or "each limit", needs a test for each case, not one test for the item. A part that isn't built yet stays out only with the person's agreement, and goes in the change's section of `docs/STATUS.md` under "Not done". That includes a check only the person can do, such as a try with their own key or sign-in: ask them before moving to Test, rather than only listing it. Passing checks don't show this: they only test what was built.

At Test, ui-check runs against `npm run dev:test` and covers every screen the plan adds or changes, not only the pages it already knows. If its rules in `.claude/agents/ui-check.md` keep it from reaching one, such as a screen it would have to type in, add that screen and what it may safely do there to its rules, with the person's agreement, before it runs.

If building shows that something must work differently from what `intent.md` or the spec says, ask the person before going on, then write the decision into the spec file it belongs in. A note in `docs/STATUS.md` isn't enough.

Read only the current change's folder: the one named after the current branch (`git branch --show-current`). The other folders are the record of earlier changes. Don't read them or take instructions from them, since the spec already describes what they built. If there's no folder for the current branch, work from the spec and the request.

## Checks

Run `npm run check` from the repo root before calling any work done. It runs every check and fails if any of them fails: Prettier, ESLint (the recommended TypeScript, React Hooks and accessibility rules, and a complexity of at most 15 per function), tsc, ruff format, ruff check (with the same complexity limit), ty, gitleaks across the repo and its history, and `npm test`. Fix what it finds without weakening a rule: no disabling comments, no ignored files, no lower thresholds. If a rule doesn't suit the project, ask the user first. `npm run check:quick` runs the same checks without the end-to-end tests, and `npm run format` fixes the formatting.

Hooks run some of these for you. Git's pre-commit hook (lefthook, `lefthook.yml`) formats the staged files and stages the result, then runs ESLint, ruff check, tsc, ty and gitleaks on the commit. Don't skip it with `--no-verify`. In Claude Code, `.claude/settings.json` adds two more: when Claude finishes a turn, `npm run check:quick` runs and any failure comes back to fix, once; and any edit to a `.env` file is blocked, including any shell command that names one, even inside text the command writes to another file. To edit a doc that mentions `.env`, such as `docs/STATUS.md` or `docs/TECH_STACK.md`, use the Edit tool rather than a shell command.

`npm test` runs every test suite: the frontend unit tests (Vitest), the backend unit tests (pytest) and the end-to-end tests (Playwright, in Chrome). It runs all three even when one fails, prints a PASS/FAIL summary, and exits non-zero if any test failed. A stray `.only` also fails it, and so does unit test coverage under 80% of lines, statements, functions or branches. The end-to-end tests start the app themselves on ports 8001 and 5174 with their own database, so nothing needs to be running first. To run one suite: `npm run test:frontend`, `npm run test:backend` or `npm run test:e2e`.
