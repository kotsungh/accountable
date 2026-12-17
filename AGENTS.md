# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/intent.md`: what we're building
- `docs/spec.md`: the requirements and design, including the chosen mockup
- `docs/plan.md`: the build plan, its phases, risks and tests
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far, and how to run the app

Update `docs/STATUS.md` when you finish a piece of work

## Testing

Run `npm test` from the repo root before calling any work done. It runs every suite: the frontend unit tests (Vitest), the backend unit tests (pytest) and the end-to-end tests (Playwright, in Chrome). It runs all three even when one fails, prints a PASS/FAIL summary, and exits non-zero if any test failed. A stray `.only` also fails it. The end-to-end tests start the app themselves on ports 8001 and 5174 with their own database, so nothing needs to be running first. To run one suite: `npm run test:frontend`, `npm run test:backend` or `npm run test:e2e`.
