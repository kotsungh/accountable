# How it's built

Part of the spec. [`docs/spec.md`](../spec.md) is the summary of the whole product, with the index of every area file.

The stack is in `docs/TECH_STACK.md`.

## Data

The backend keeps the data through SQLAlchemy Core, with no raw SQL. For now the database is one SQLite file. Later it's Supabase's Postgres, so the code uses nothing that only SQLite understands (see "Built to grow" below).

The database enforces the foreign keys, so deletes cascade in the database itself. On SQLite that takes `PRAGMA foreign_keys = ON` on every connection.

The tables are made by numbered Alembic migrations, starting with `0001`. The backend runs any that are missing when it starts, and loads the sample data when the database is new.

Every table has `id` (integer primary key), `created_at` and `updated_at`, which the server sets. Each table's own columns, and its indexes, are in its area file.

## Libraries

| Need | Library |
|---|---|
| Pages and addresses | React Router |
| Loading and saving data | TanStack Query |
| Tables | TanStack Table |
| Drag and drop | dnd-kit (`@dnd-kit/core`, `@dnd-kit/sortable`) |
| Charts | Recharts |
| Dialogs, menus, popovers | Radix UI |
| Searchable pickers | cmdk, inside a Radix popover |
| Forms | React Hook Form |
| Messages | Sonner |
| Dates | date-fns |
| Icons | Lucide |
| Backend | FastAPI, Pydantic, SQLAlchemy Core, Alembic for migrations, Uvicorn |

## Folders

Code is grouped by area of the product. Code that any area can use sits at the top level. Today there's one area, the CRM.

- **`frontend/`:** the React app (npm workspace).
  - Shared code sits at the top of `frontend/src/`: the page frame, the list of sections, the UI components, formatting, messages, the API client and the brand's colors.
  - The CRM is in `frontend/src/crm/`.
- **`backend/`:** the FastAPI app.
  - Shared code sits at its top level: settings, the clock, the database connection, the migrations and the seed command.
  - The CRM is in `backend/crm/`: its tables, rules, queries, routes and sample data.
- **`e2e/`:** the Playwright tests.
- **`scripts/`:** the Node scripts behind the npm commands.
- **`data/accountable.db`:** the database file, ignored by git. The `DATABASE_URL` setting can point elsewhere. That's how the tests get a database of their own, and later how the app reaches Supabase.

## Built to grow

Accountable will gain sign-in and teammates, Supabase and Render, and new areas such as products, quotes, invoices and bills, often built by several people or agents at once. These rules keep those changes as additions rather than rewrites:

- **Areas:**
  - A new area gets its own folders, next to `crm/`.
  - Anything two areas need moves to the shared top level.
- **Migrations:** every change to the tables is a new numbered migration. Migrations already merged are never edited.
- **Money:** amounts are stored as integer cents, in columns ending `_cents`, and never as floating-point numbers.
- **A portable database:**
  - The database is chosen by `DATABASE_URL`, and SQLite-only setup lives in one place in `backend/db.py`.
  - Queries use no SQLite-only functions. For example, figures by month use date ranges worked out in Python, not `strftime`.
  - Constraints are named by one naming rule, so migrations work the same on Postgres.
  - Times are stored in UTC and shown in the computer's time zone. Dates such as close dates and follow-up dates are plain dates.
- **Routes:** every route gets its database connection from one FastAPI dependency. Sign-in will add "the current user" the same way, in one place.
- **Colors** are named by role ([look-and-feel.md](look-and-feel.md), Colors). Each mode sets every role, so a new screen gets both modes for free.
- **Sections:** the top bar, the routes and the layout test all read one list of sections, so a new section is one entry.
- **Ports:** the dev and test ports come from settings, with the defaults below, so two copies of the repo can run their tests at once.

Left for later changes, because the structure above makes them additions:

- a user or owner on each record
- changeable stages
- search on the server
- other currencies

## Commands

- **`npm run dev`:**
  - Needs Node.js and uv, installed once, as `docs/TECH_STACK.md` says.
  - Installs the npm packages and runs `uv sync` if they're missing, using only Node's built-in modules for this step. That needs an internet connection the first time only.
  - Starts the backend at `http://127.0.0.1:8000` and the frontend at `http://localhost:5173`, or the ports in `ACCOUNTABLE_API_PORT` and `ACCOUNTABLE_WEB_PORT`. The frontend passes `/api` requests to the backend. The backend brings the database up to date with the migrations as it starts.
  - Opens the browser at the dashboard.
  - Ctrl+C stops both.
- **`npm run seed`:**
  - Brings the database up to date with the migrations.
  - Warns "This replaces all your data with the sample data. Every change you've made will be lost. Type yes to continue:" and resets the data only after "yes". With `--yes`, it doesn't ask.
  - `npm run seed -- --yes` skips the question, for tests and scripts. Without a terminal to ask in and without `--yes`, `npm run seed` stops and changes nothing.
- **`npm test`:** runs Vitest, then pytest, then Playwright in Chrome, and fails if any of them fails, or if the unit tests cover less than 80% of the frontend's or the backend's code.
- **`npm run check`:** runs every check, and fails if any of them fails: Prettier and ESLint for the frontend, ruff format and ruff check for the backend, at most 15 paths through any function, tsc and ty, gitleaks for secrets in the repo and its history (the git-ignored `.env` is allowed), then `npm test`. Needs gitleaks, installed once.
- **`npm run check:quick`:** the same checks without the end-to-end tests.
- **`npm run format`:** fixes the formatting, with Prettier and ruff format.
- **Hooks:**
  - **Git pre-commit** (lefthook, installed by `npm install`): formats the staged files with Prettier and ruff format and stages the result, leaving any unstaged changes out. Then it runs ESLint and ruff check on the staged files, tsc and ty on the whole project, and gitleaks on what's staged. Any failure stops the commit. It skips the tests to stay quick.
  - **Claude Code, when Claude finishes a turn:** runs `npm run check:quick`. If it fails, Claude is sent the failing steps' output and keeps working. It blocks only once in a row, so Claude can always stop.
  - **Claude Code, before a file edit or shell command:** blocks any change to `.env`, or to `.env.*` except `.env.example`, and any shell command that names one.
- **Claude Code subagents** (`.claude/agents/`), both on Sonnet, and neither changes code:
  - **reviewer:** reviews a branch's changes against `main` with `docs/REVIEW.md`, in separate passes, and reports its findings as Important, other findings and at most five nits. It has Read, Grep, Glob and Bash, and a hook of its own (`.claude/hooks/readonly-bash.mjs`) allows only shell commands that read, such as `git diff`, `git log`, `git show` and `grep`.
  - **ui-check:** opens each page of the running app with the Playwright MCP server, at 1280 and 1920 pixels wide, saves a screenshot of each in `.playwright-mcp/ui-check/`, which git ignores, and reports what's broken or off-brand against the brand skill and this spec. It doesn't save, delete or move anything in the app.

## API

JSON under `/api`. Bad input gets a 422 with a message for each field. A missing record gets a 404. Changing an entry Accountable wrote gets a 409.

Each area's requests are in its area file: [organizations.md](organizations.md), [contacts.md](contacts.md), [deals.md](deals.md), [pipeline.md](pipeline.md), [activities.md](activities.md) and [dashboard.md](dashboard.md).

## Speed

- The list requests return all the rows a table needs in one response. The browser searches, sorts and pages them, so typing in the search box doesn't wait on the server.
- The dashboard and pipeline figures are worked out by the database, using the indexes listed with each table in the area files.
- The pipeline draws at most 25 cards a column until more are asked for ([pipeline.md](pipeline.md), Long columns). Drawing every card, over 500 with the large data set, made it the one page slower than a second on a slower computer.
- The target, with 3,000 of each kind of record: every request answers in under 300 milliseconds, and every page is drawn in under a second.
