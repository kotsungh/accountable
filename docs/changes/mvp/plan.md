# Plan: building the Accountable MVP

This plan builds what `docs/changes/mvp/intent.md` asks for, in the design that `docs/spec.md` describes, with the stack in `docs/TECH_STACK.md`. Read all three before starting. Mockup B, `docs/mockups/b-midnight.html` and its screenshot, is the guide to the look.

The structure follows "Built to grow" in spec section 7:

- Code is grouped by area, with the CRM in `crm/` folders and shared code at the top level.
- The tables come from numbered Alembic migrations.
- Money is stored as integer cents.
- The database is portable to Postgres.
- Routes get their connection from one dependency.
- Colors are named by role.
- One list of sections drives the top bar, the routes and the tests.
- Ports come from settings.

The repo has no app code yet. Node.js 24 and uv are installed on the student's computer (Windows 11).

## Files that change

Almost every file is new. Generated files, such as `package-lock.json` and `uv.lock`, are committed but never edited by hand.

### Repo root

| File | What it holds |
|---|---|
| `package.json` | New. The `frontend` npm workspace and the scripts: `dev`, `test`, `seed`, `test:frontend`, `test:backend` and `test:e2e`. `test` runs `scripts/test.mjs`, which runs all three test scripts even when one fails, prints a PASS/FAIL summary and exits non-zero if any failed. `seed` runs `uv run python -m backend.seed`, so `npm run seed -- --yes` passes `--yes` through. Its one dev dependency is `@playwright/test` |
| `package-lock.json` | New, generated |
| `pyproject.toml` | New:<br>• Dependencies: FastAPI, Uvicorn, SQLAlchemy, Alembic and Pydantic.<br>• A dev group: pytest and httpx.<br>• `[tool.uv] package = false`, because the backend runs from the repo and isn't installed.<br>• `[tool.alembic]` with `script_location = "backend/migrations"`.<br>• pytest: `pythonpath = ["."]` and `testpaths = ["backend/tests"]` |
| `uv.lock` | New, generated |
| `scripts/dev.mjs` | New. Behind `npm run dev`, using only Node's built-in modules:<br>• Runs `npm install` if `node_modules` is missing, and `uv sync` if `.venv` is missing.<br>• Starts the backend and Vite on the ports from `ACCOUNTABLE_API_PORT` (8000) and `ACCOUNTABLE_WEB_PORT` (5173).<br>• Opens the browser at the dashboard.<br>• Stops both on Ctrl+C |
| `AGENTS.md` | Adds `docs/spec.md` and `docs/plan.md` to "Where to find things" |
| `docs/STATUS.md` | How to set up (install Node.js and uv once) and run the app, and what each phase finished |

`.gitignore` already ignores `*.db`, `node_modules/`, `.venv/`, `test-results/`, `playwright-report/` and `tmp/`, so it doesn't change. The database lives at `data/accountable.db`, and the backend creates the `data/` folder when it's missing.

### Backend, shared code, in `backend/`

| File | What it holds |
|---|---|
| `__init__.py` | Empty |
| `settings.py` | `DATABASE_URL` (default `sqlite:///data/accountable.db`), the ports, and test mode (`ACCOUNTABLE_TEST_MODE=1`) |
| `clock.py` | `today()` and `now()`, the computer's local date and time, and the UTC conversions for stored times. The one place the app asks what day it is, so tests can set it |
| `db.py` | <br>• The engine, made from `DATABASE_URL`.<br>• The SQLite-only setup, applied only when the URL is SQLite: `PRAGMA foreign_keys = ON` and WAL mode on every connection.<br>• The shared `MetaData`, with a naming rule for constraints and indexes.<br>• `get_connection()`, the FastAPI dependency every route uses: one connection in one transaction per request.<br>• `upgrade()`, which runs Alembic's missing migrations |
| `migrations/env.py`, `script.py.mako` | Alembic's set-up, using `DATABASE_URL` and the shared `MetaData`, with `render_as_batch` so later changes to tables work on SQLite |
| `migrations/versions/0001_crm_tables.py` | The four CRM tables with their checks, foreign keys and indexes from spec section 2. Revision ids are numbered (`0001`, `0002`, and so on) |
| `main.py` | The FastAPI app:<br>• Includes each area's router (only `crm` for now) and `/api/health`.<br>• On start, runs `upgrade()`, then loads the sample data if the database is new.<br>• Mounts the testing routes only in test mode |
| `testing.py` | `POST /api/test/reset`, which reloads the sample data or, with `?size=large`, the large data set. It exists only in test mode |
| `seed.py` | The command behind `npm run seed`:<br>• Runs `upgrade()`.<br>• Asks for "yes", accepts `--yes`, and stops without changing anything when there's no terminal to ask in.<br>• Then empties the tables and calls each area's sample data loader |

### Backend, the CRM, in `backend/crm/`

| File | What it holds |
|---|---|
| `__init__.py` | Empty |
| `tables.py` | The four tables as SQLAlchemy Core `Table`s on the shared `MetaData`, matching migration `0001` |
| `rules.py` | Stages and their usual probabilities, and which stages are open. The move rules from spec section 3, in one function that every way of moving a deal calls: probability, position, `furthest_stage`, close date, Won making a customer, the lost reason, and the timeline entries. Also the late, overdue and upcoming tests |
| `queries.py` | The SQLAlchemy Core queries: lists with their counts and names, timelines, delete counts, pipeline columns and every dashboard figure. Counts come from grouped queries, never one query per row. Figures by month use date ranges from Python, not SQL date functions |
| `schemas.py` | Pydantic models for every request and response, with the spec's plain-English errors, such as "Enter a name" and "Choose an organization". Amounts are sent as `_cents` integers |
| `routes/organizations.py`, `contacts.py`, `deals.py`, `activities.py`, `pipeline.py`, `dashboard.py` | The API in spec section 7. Every route takes its connection from `get_connection()` |
| `router.py` | One `APIRouter` holding all the CRM routes, which `main.py` includes |
| `sample_data.py` | The sample data from spec section 8, built from a fixed random seed with dates relative to `today()`. Deals go through the move function in `rules.py`, so their history and `furthest_stage` are right. Also the large data set, with 3,000 of each record |

### Backend tests, in `backend/tests/`

| File | What it holds |
|---|---|
| `conftest.py` | Fixtures:<br>• A migrated database made once per test run, then copied fresh for each test, so tests stay quick.<br>• A clock set to a fixed date.<br>• An API client |
| `test_*.py` and `crm/test_*.py` | The shared tests and the CRM tests listed under Proof |

### Frontend, shared code, in `frontend/`

| File | What it holds |
|---|---|
| `package.json` | React, React Router, TanStack Query, TanStack Table, dnd-kit (`core`, `sortable`, `utilities`), Recharts, Radix UI (dialog, dropdown menu, popover), cmdk, React Hook Form, Sonner, date-fns, lucide-react and the three `@fontsource` font packages. Dev: Vite, TypeScript, Vitest, jsdom and Testing Library |
| `vite.config.ts` | The port from `ACCOUNTABLE_WEB_PORT`, sending `/api` to the port in `ACCOUNTABLE_API_PORT`, and the Vitest settings |
| `tsconfig.json`, `index.html` | Standard |
| `src/main.tsx`, `src/App.tsx` | Start-up, the query client, and the page frame: the top band, the server banner and the message area. The routes are built from `sections.ts` |
| `src/sections.ts` | The one list of sections: name, address and page. The top bar, the routes and the layout test all read it |
| `src/styles/palette.css` | The brand's colors and tints, used only by `tokens.css` and the stage colors |
| `src/styles/tokens.css` | Colors named by role (`--surface`, `--panel`, `--ink`, `--ink-muted`, `--inverse`, `--accent`, `--danger`, `--focus` and so on), plus radii, spacing and type sizes |
| `src/styles/global.css` | The fonts from `@fontsource`, and base styles that use only the tokens |
| `src/api/client.ts` | Fetch with error handling, and turning the server's errors into field messages |
| `src/lib/format.ts` | Money from cents (`$48,000` and `$1.52M`), dates, times, "2 hours ago" and "3 days overdue" |
| `src/lib/search.ts` | Table search: ignores case and matches any part of the chosen columns |
| `src/lib/notify.ts` | `useNotify()`, the one way to show a message such as "Deal saved", wrapping Sonner |
| `src/components/` | Shared pieces: `TopBar`, `PageHeader`, `Panel`, `Button`, `Badge`, `Dialog`, `ConfirmDelete`, `DataTable` (search, sort, 50 rows a page), `RecordPicker` (cmdk inside a Radix popover) and `ServerBanner` |
| `src/pages/DashboardPage.tsx` | The dashboard's frame. It lays out the sections each area supplies, which for now is the CRM's, so a later area such as invoices adds its own section |

### Frontend, the CRM, in `frontend/src/crm/`

| File | What it holds |
|---|---|
| `api.ts` | The CRM's types and a TanStack Query hook for each request and change |
| `stages.ts` | Stage and status names, and their role colors from the tokens |
| `rules.ts` | Late, overdue and upcoming, expected revenue, and the board after a move, with its totals, for the instant update on the pipeline |
| `deleteMessages.ts` | The confirm text from the server's counts, leaving out parts with zero |
| `components/` | `Timeline`, `ActivityForm`, `LostReasonDialog`, `StageBar`, `StageBadge` and `StatusBadge` |
| `forms/` | `OrganizationForm`, `ContactForm` and `DealForm`, with React Hook Form. Values are entered in whole dollars and sent as cents |
| `pages/` | `OrganizationsPage`, `OrganizationPage`, `ContactsPage`, `ContactPage`, `DealsPage` and `DealPage` |
| `dashboard/` | `CrmDashboard`, the CRM's dashboard sections: `HeadlinePanel` (the Midnight panel with the figures and the revenue chart), `WonLostChart`, `PipelineByStage`, `SalesFunnel`, `FollowUps` and `RecentActivity` |
| `pipeline/` | `PipelinePage`, `SummaryBand`, `Board`, `Column`, `DealCard`, `MoveMenu` and `announcements.ts`, the screen-reader messages |
| `**/*.test.ts(x)` | The Vitest tests under Proof, next to what they test |

### End-to-end tests, in `e2e/`

| File | What it holds |
|---|---|
| `playwright.config.ts` | <br>• The installed Google Chrome (`channel: 'chrome'`) and one worker.<br>• Two web servers on their own ports, from `ACCOUNTABLE_E2E_API_PORT` (8001) and `ACCOUNTABLE_E2E_WEB_PORT` (5174), so a running `npm run dev` or another copy of the repo is never touched.<br>• The backend runs in test mode, with a fresh database at `tmp/e2e/accountable.db`.<br>• Traces and screenshots are kept on failure |
| `helpers.ts` | Resetting the data before each test, failing any test that logs a browser console error, and a drag helper that moves the mouse in small steps, as dnd-kit needs |
| `*.spec.ts` | The tests listed under Proof |

## Order of work

Work in phases. Each phase ends with every test passing and `docs/STATUS.md` updated, and it's a commit point. If a usage limit stops the build, carry on from the last finished phase.

### Phase 1: The skeleton

- The root `package.json` with the workspace and scripts, `pyproject.toml` and `uv sync`, and the Vite React TypeScript app.
- `settings.py`, `clock.py`, `db.py` with `get_connection()` and `upgrade()`, Alembic set up with no migrations yet, and `main.py` with `/api/health`.
- `sections.ts` with the five sections, and `palette.css` and `tokens.css` with the role names.
- `scripts/dev.mjs`. Check on this computer that, from a clean clone:
  - `npm run dev` starts both servers and opens the dashboard address.
  - The ports can be changed through the settings.
  - Ctrl+C stops both, leaving nothing running on either port.
- One placeholder test in each of Vitest, pytest and Playwright, wired into `npm test`. The Playwright one opens the app and sees the top band.

**Done when** `npm run dev` and `npm test` both work from a fresh clone.

### Phase 2: Data and rules, in the backend

- Migration `0001`, `crm/tables.py` and the test that the two match.
- Then `crm/rules.py`, `crm/queries.py`, `crm/schemas.py` and every route.
- Write the pytest tests for each rule as it's written. The move rules and the delete counts come first, as everything else leans on them.
- Every list query is a single grouped query from the start, and no query uses an SQLite-only function.

**Done when** every backend test listed under Proof passes, apart from the sample data and speed tests.

### Phase 3: Sample data and the seed command

- `crm/sample_data.py`, `seed.py` and loading the sample data on first start.
- `testing.py`, mounted only in test mode.
- The speed tests against the large data set. Fix any slow query here, with indexes or grouping, before any screen depends on it.

**Done when** the seed and speed tests pass, and a fresh `npm run dev` serves the sample data from the API.

### Phase 4: The frontend frame

- `global.css` and the fonts, `TopBar` as the Midnight band, the routes built from `sections.ts`, the API client, `ServerBanner` and `useNotify`.
- The shared components: `Panel`, `Button`, `Badge`, `Dialog`, `ConfirmDelete`, `DataTable` and `RecordPicker`.
- `format.ts`, `search.ts`, `crm/stages.ts`, `crm/rules.ts` and `crm/deleteMessages.ts`, with their Vitest tests.
- Screens use only the role tokens, never the brand's hex codes.

**Done when** every section's address shows the band and an empty page with its heading, and the Vitest tests pass.

### Phase 5: Tables, forms and record pages

- The organizations, contacts and deals tables, with search, sort, 50 rows a page, add, edit and delete.
- The status filter on contacts, kept in the address.
- The three record pages, with their linked records, `Timeline`, `ActivityForm` (log, edit, delete, mark done) and the deal page's `StageBar`.
- `LostReasonDialog`, used by the stage bar and the deal form.
- The end-to-end tests for tables, record pages and activities.

**Done when** those end-to-end tests pass, and each page has been looked at in the browser at 1280 and 1920 pixels wide.

### Phase 6: The pipeline

This is the riskiest phase (see Risks).

- `SummaryBand`, then `Board`, `Column` and `DealCard` with dnd-kit: one sortable list per column, dragging between and within columns, and a 5-pixel start distance so a click still opens the deal.
- **Dropping a card:**
  - The card and every total move at once, from `crm/rules.ts`, and the move request goes to the server.
  - If the server refuses, the board goes back and a message says why.
  - A drop on Lost opens the reason dialog. The move request goes when the dialog closes, with the reason or without it.
- **Moving without a mouse:**
  - The keyboard sensor, with a coordinates getter that moves between columns with the left and right arrows.
  - The `MoveMenu`.
  - The announcements.
- "Add deal" in each column, and the Won and Lost columns covering the last 90 days.
- The pipeline and keyboard end-to-end tests.

**Done when** those tests pass, including the order of cards after a refresh, and moving cards by hand feels right with both mouse and keyboard.

### Phase 7: The dashboard

- `DashboardPage` as a frame, and `CrmDashboard` with its sections:
  - `HeadlinePanel`, with the four figures and the Recharts line chart in Sea Mist on Midnight, using Recharts' keyboard layer.
  - `WonLostChart`.
  - `PipelineByStage`: the split bar and the table under it.
  - `SalesFunnel`.
  - `FollowUps`, with "Mark done".
  - `RecentActivity`, as a timeline.
- Each chart's text summary for screen readers.
- The dashboard end-to-end tests.

**Done when** those tests pass and the dashboard matches mockup B by eye at 1280 and 1920 pixels.

### Phase 8: Finish and prove

- A keyboard-only pass through every page and dialog. Fix any place where focus is lost or can't be seen.
- A comparison of every page with mockup B and the brand skill, at 1280 and 1920 pixels.
- A check that no request leaves the computer and that the console is clean on every page.
- The speed end-to-end test against the large data set.
- A search of `frontend/src` for brand hex codes outside `palette.css` and the stage colors.
- `docs/STATUS.md`: how to set up and run the app, `npm test` and `npm run seed`, and what's done.
- Then the student's own run through every section and action, as intent criterion 10 asks.

**Done when** `npm test` passes in full and every check under "By hand" below has been done.

## Risks

1. **Drag and drop across columns with dnd-kit.** Sorting within columns and moving between them, with positions that survive a refresh, is the hardest part of the build. Cards can flicker or land in the wrong place, especially at the ends of a column or in an empty one.
   *Mitigation:* follow dnd-kit's documented multiple-containers pattern. Keep the board's state in one place, shared by the drop handler and `crm/rules.ts`. The server renumbers the positions in a column in one transaction, so the order can't drift. Test drops at the top, the middle, the bottom and into an empty column.
2. **Driving drag and drop from tests.** Playwright's `dragTo` moves too fast for dnd-kit's 5-pixel start distance.
   *Mitigation:* the `helpers.ts` drag moves the mouse in steps and waits for the drop to settle. Test the keyboard moves too, which are steadier.
3. **The Lost reason and the moment of the move.** The spec says the server hears of a move at the drop. A drop on Lost is the exception in this plan: the request waits for the reason dialog, so the reason is part of the single "Moved to Lost" entry, which can't be edited later. If the page is closed with the dialog still open, the move is lost.
   *Mitigation:* the dialog is modal and needs a choice. Escape counts as Skip, which sends the move. The exception is recorded in the spec's Pipeline section.
4. **`npm run dev` on Windows, Mac and Linux.** Starting `uv` and Vite from Node differs between systems, and Ctrl+C can leave a server running on Windows.
   *Mitigation:* spawn through the shell, and stop each child's whole process tree on exit. On Windows that means `taskkill /T`. It's checked by hand on this Windows computer in Phase 1. Mac and Linux aren't available here, so that risk remains and goes in `docs/STATUS.md`.
5. **Migrations and tables drifting apart.** `crm/tables.py` and the migrations describe the same tables twice. A column added to one and not the other breaks the app or the next migration.
   *Mitigation:* a pytest test runs every migration on an empty database and asks Alembic to compare the result with the shared `MetaData`. Any difference fails. New changes to the tables always come as a new migration, never an edit to a merged one.
6. **SQLite now, Postgres later.** Code that works on SQLite can fail on Postgres. Examples: SQLite-only date functions, `LIKE` ignoring case on SQLite but not on Postgres, loose types, and constraints without names.
   *Mitigation:*
   - The rules in spec section 7, "Built to grow": no SQLite-only functions, figures by month from Python date ranges, named constraints, money as integer cents and times in UTC.
   - Table search happens in the browser, so `LIKE` isn't used.
   - The SQLite-only setup sits in one place in `db.py`.
   - The pytest suite reads `DATABASE_URL`, so the same tests can run against Postgres when Supabase arrives.
7. **Tests touching each other's data, or the student's.** The end-to-end tests change data.
   *Mitigation:* they use their own database file and ports, and reset the data before each test through an endpoint that exists only in test mode. A pytest test checks the endpoint is missing outside test mode.
8. **SQLite ignoring foreign keys.** SQLite turns foreign keys off by default, so cascading deletes would silently not happen.
   *Mitigation:* turn them on for every SQLite connection in `db.py`. The delete tests check every cascade and every link set to empty.
9. **Speed with 3,000 of each record.** A list that counts per row, a contact timeline that scans every activity, or drawing thousands of table rows would break the one-second target.
   *Mitigation:*
   - Grouped queries, and indexes on every link and date that's searched.
   - 50 rows per page in the tables.
   - Won and Lost columns limited to 90 days.
   - Speed tests in pytest and Playwright on the large data set from Phase 3 onward.
10. **"Today" at the edges.** Late deals, overdue follow-ups, the 7-day window, the 90-day columns and "this month" all turn on today's date.
    *Mitigation:* the backend has one `clock.py`, and the tests set the date and check each edge: today, 7 days ahead, 8 days ahead, 90 and 91 days back, and the first and last of the month. The frontend's labels use the computer's date, which is the same date the backend uses.
11. **Funnel figures drifting.** `furthest_stage` has to be kept right by every move, and set right in the sample data.
    *Mitigation:* only the move function in `backend/crm/rules.py` changes it, and the sample deals go through that same function. Tests compare the funnel with hand-worked answers.
12. **Money in cents.** Cents mixed up with dollars would make values 100 times too large or too small.
    *Mitigation:* every amount column and field ends in `_cents`. Dollars exist only in the deal form and in `format.ts`, and both are unit-tested.
13. **Brand colors in charts.** Marigold and Coral are close, and the light colors are faint on white.
    *Mitigation:* every chart names its stages and series in text (spec section 5). Each chart is checked by eye against mockup B.
14. **Fonts and offline use.** A stray Google Fonts link, or a library that loads from a CDN, would break offline use.
    *Mitigation:* fonts come only from `@fontsource`. An end-to-end test fails if any request goes outside the computer.
15. **The size of the build and usage limits.** Day 3 is the heaviest day, and the structure for growth adds a little work up front.
    *Mitigation:* the phases are commit points, so the work can stop and carry on. The order puts the risky work, the backend rules and the pipeline, before the dashboard.

What this plan decided against:

- **Server-side search and paging:** a few thousand rows are quick to search in the browser.
- **A built frontend for the end-to-end tests:** the Vite dev server is simpler and fast enough.
- **Separate test databases per Playwright worker:** one worker is enough for now.
- **Things left for their own intents** (spec section 7): a user or owner on each record, changeable stages and other currencies.

## Proof

`npm test` runs all three groups below and fails if any test fails. Then the checks by hand are done before the MVP is called finished.

### Frontend unit tests (Vitest)

| File | What it proves |
|---|---|
| `lib/format.test.ts` | Cents shown as `$48,000`, `$1.52M` and `$935K`. "Jan 12, 2027", "2:30 PM", "2 hours ago" and "Yesterday". "3 days overdue", "1 day overdue", "Due today", "Due tomorrow" and "Due Fri, Dec 18" |
| `lib/search.test.ts` | Case is ignored, part of a word matches, only the chosen columns are searched, and an empty search returns everything |
| `components/DataTable.test.tsx` | Clicking a heading sorts, clicking again reverses it, and `aria-sort` follows. "Showing 1–50 of 120", and Next and Previous. The "No contacts match" message |
| `components/TopBar.test.tsx` | The top bar shows every entry in `sections.ts`, in order, and marks the current one |
| `crm/rules.test.ts` | Late only for open deals before today. Overdue, upcoming (today through today plus 7) and later, with done follow-ups never shown. Expected revenue in cents. The board after a move: positions in both columns and every total, including a drop on the same column and a drop into an empty one |
| `crm/deleteMessages.test.ts` | The three messages from the spec, parts with zero left out, and "them" and "their" for contacts |
| `crm/forms/DealForm.test.tsx` | Probability fills in from the stage and is locked at Won and Lost. The lost reason field shows only at Lost. "Enter a name" and "Choose an organization" stop a save, but a deal without a main contact saves. Whole dollars entered are sent as cents |
| `crm/pipeline/MoveMenu.test.tsx` | The menu lists every stage but the card's own. "Move up" is unavailable at the top, and "Move down" at the bottom |

### Backend unit tests (pytest)

| File | What it proves |
|---|---|
| `test_migrations.py` | Every migration runs on an empty database, and the result matches the shared `MetaData` exactly. Revision ids are numbered in order |
| `test_db.py` | SQLite connections have foreign keys turned on. `get_connection()` rolls back a request that fails, so nothing half-done is saved |
| `test_persistence.py` | Changes made through one app are all there when a new app opens the same database file, as after a restart |
| `test_seed.py` | `upgrade()` runs before anything is replaced. A new database is filled on start and an existing one is left alone. The command changes nothing without "yes", stops with no terminal, and resets with `--yes` |
| `test_testing_route.py` | The reset endpoint is missing outside test mode |
| `crm/test_organizations.py` | Add, read, edit and delete. A name is required. The list's contact count, open deal count and open value are right |
| `crm/test_contacts.py` | Add, read, edit and delete. The organization is optional, emails are checked, and the status is lead, qualified or customer, starting as lead |
| `crm/test_deals.py` | An organization is required, and the main contact isn't. `value_cents` is 0 or more and a multiple of 100, and the probability is 0 to 100. A new deal takes its stage's probability. The late flag and expected revenue in the list are right. An edit that changes the stage follows the move rules |
| `crm/test_moves.py` | Every move rule in spec section 3:<br>• Probability is reset on a stage change, and one set by hand is kept until then.<br>• A deal lands at the chosen place or the top, and the other cards close up or make room.<br>• A move within a column writes no entry.<br>• `furthest_stage` only goes forward.<br>• Won and Lost set the close date to today.<br>• Won makes the main contact a customer with one "Status changed" entry, or does nothing if there's no contact or they're already a customer, and the contact stays a customer if the deal leaves Won.<br>• The lost reason is saved, appears in the entry and is cleared on leaving Lost, and a blank reason writes the entry without one.<br>• A deal created at Won makes its contact a customer and writes no "Moved" entry |
| `crm/test_activities.py` | An activity is logged on exactly one contact or deal, of one of the four types, with an optional follow-up. Mark done, edit and delete work. Editing or deleting an entry Accountable wrote gets a 409. Times come back in UTC |
| `crm/test_timelines.py` | Newest first, then by newest id. A contact's timeline includes the entries on their deals, each naming its deal, and follows a change of main contact |
| `crm/test_delete.py` | The counts for all three kinds of record. Then that deleting does exactly what the counts said: an organization's deals and their activities go and its contacts stay with no organization; a contact's activities go and their deals stay with no main contact; a deal's activities go |
| `crm/test_pipeline.py` | Every open deal is shown, but only won and lost deals closed in the last 90 days (day 90 in, day 91 out). Cards are in position order, and each column's totals are right |
| `crm/test_dashboard.py` | On a small hand-built data set: open value, expected revenue, won this month, win rate, revenue and won and lost counts for each of 12 months, the funnel, the follow-ups due (overdue, today, today plus 7 in, today plus 8 out, done ones out), and the 10 latest entries with future ones left out |
| `crm/test_sample_data.py` | 15 organizations, 45 contacts, 35 deals and about 100 logged activities, with every status, stage and type. 3 late deals and 3 with no main contact. Every won deal's contact is a customer. 6 follow-ups upcoming and 4 overdue. The same data every time, and dates move with `today()` |
| `crm/test_speed.py` | With 3,000 of each record, every list, timeline, pipeline and dashboard request answers in under 300 milliseconds |

### End-to-end tests (Playwright, in Chrome)

Every test fails if the browser logs a console error.

| File | What it proves | Intent criteria |
|---|---|---|
| `smoke.spec.ts` | The app opens on the dashboard with sample data, every section shows sample data, and no request leaves the computer | 1 |
| `organizations.spec.ts` | Add, search, sort, edit and delete, with the delete message and its counts, all kept after a refresh. An organization's page lists its contacts and deals, and "Add contact" starts with the organization filled in | 2, 3 |
| `contacts.spec.ts` | The status filter and its address. A contact saved with no organization. Edit and delete with the delete message. A contact's timeline includes their deals' entries | 2, 3, 5 |
| `deals.spec.ts` | A deal can't be saved without an organization, but can without a main contact. A value entered in dollars shows the same after a refresh. Late deals stand out in the table. A stage changed in the form follows the move rules | 2, 3, 4 |
| `pipeline.spec.ts` | **Dragging:**<br>• A card dragged to another column changes its stage and probability, and the deals table shows both.<br>• The board and column totals change at once.<br>• A card dropped higher or lower in its own column stays there after a refresh.<br>**Won and Lost:**<br>• A drop on Lost asks for a reason, which can be saved or skipped, and the reason shows on the deal and in its timeline.<br>• A drop on Won sets today's close date, makes the contact a customer, and their timeline says so.<br>**Columns:**<br>• "Add deal" in a column starts the deal at that stage.<br>• Late cards stand out | 4, 5, 6 |
| `activities.spec.ts` | A note, call, email and meeting, each with a follow-up, logged on a contact and on a deal, appear newest first. The follow-ups show on the dashboard as overdue or upcoming, and leave it when marked done there or in a timeline. Logged entries can be edited and deleted, and entries Accountable wrote have no actions | 5 |
| `dashboard.spec.ts` | Every figure matches the API's data. Winning a deal updates "Won this month" and the revenue chart. A new follow-up appears in the list | 6 |
| `keyboard.spec.ts` | With the keyboard only:<br>• Moving between sections.<br>• Adding, editing and deleting a record through its dialogs, with Escape returning focus.<br>• Sorting a table.<br>• Moving a card with Space and the arrow keys, and with its Move menu.<br>• Marking a follow-up done | 8 |
| `layout.spec.ts` | Every section in `sections.ts`, and a record page of each kind, at 1280 and 1920 pixels:<br>• No sideways scrolling.<br>• The pipeline's six columns all visible.<br>• A screenshot of each page at both widths, saved for the check by eye | 7 |
| `speed.spec.ts` | With the large data set, every page shows its content and every search answers in under a second | 9 |

### By hand

- Every page compared with mockup B and the brand skill, at 1280 and 1920 pixels wide, using the layout test's screenshots and the live app.
- `npm run dev` from a fresh clone: it installs what's missing, opens the dashboard, and stops cleanly with Ctrl+C.
- `npm run seed`: answering anything but "yes" changes nothing, and "yes" brings back the sample data.
- Changes are still there after the app is stopped and started again.
- The student uses every section and action end to end, as a salesperson would, with the browser's console open and empty (intent criterion 10).
