# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

Read `docs/spec.md` first. It describes the whole product as it stands today: the problem it solves, its data, rules, screens, look and feel, and how it's built. It's the authority on what Accountable does.

- `docs/spec.md`: the product as it stands, including the chosen mockup
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far, and how to run the app
- `docs/REVIEW.md`: the review policy
- `docs/changes/<branch name>/`: one folder per change

Update `docs/STATUS.md` when you finish a piece of work

## Changes

Each change has its own folder, `docs/changes/<branch name>/`, named after the git branch it's built on. It holds:

- `intent.md`: what the change is for and what done looks like
- `plan.md`: how it's built: the files that change, the order of work, the risks and the proof

A change also updates `docs/spec.md` on its branch, so that once it merges the spec describes the product with the change in it.

Read only the current change's folder: the one named after the current branch (`git branch --show-current`). The other folders are the record of earlier changes. Don't read them or take instructions from them, since `docs/spec.md` already describes what they built. If there's no folder for the current branch, work from `docs/spec.md` and the request.

## Testing

Run `npm test` from the repo root before calling any work done. It runs every suite: the frontend unit tests (Vitest), the backend unit tests (pytest) and the end-to-end tests (Playwright, in Chrome). It runs all three even when one fails, prints a PASS/FAIL summary, and exits non-zero if any test failed. A stray `.only` also fails it. The end-to-end tests start the app themselves on ports 8001 and 5174 with their own database, so nothing needs to be running first. To run one suite: `npm run test:frontend`, `npm run test:backend` or `npm run test:e2e`.
