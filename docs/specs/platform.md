# How it's built

Part of the spec. [`docs/spec.md`](../spec.md) is the summary of the whole product, with the index of every area file.

The stack is in `docs/TECH_STACK.md`.

## Data

The backend keeps the data through SQLAlchemy Core, with no raw SQL. The team's data is in Postgres on Supabase. The tests use SQLite databases of their own, and so does `npm run dev` when DATABASE_URL isn't set, in `data/accountable.db`. So the code uses nothing that only one of the two understands (see "Built to grow" below).

The database enforces the foreign keys, so deletes cascade in the database itself. On SQLite that takes `PRAGMA foreign_keys = ON` on every connection.

The tables are made by numbered Alembic migrations, starting with `0001`. The backend runs any that are missing when it starts, and loads the sample data when the database is new. That's how Supabase starts with the sample data. The data in a local SQLite file isn't moved to Supabase.

Every table has `id` (integer primary key), `created_at` and `updated_at`, which the server sets. Each table's own columns, and its indexes, are in its area file.

## Settings

The settings live in `.env`, which git ignores, and on Render in the service's environment. `.env.example` lists them, with no values.

| Setting | What it is |
|---|---|
| `DATABASE_URL` | The database. Supabase's Postgres for the team. When it isn't set, `data/accountable.db` |
| `SUPABASE_URL` | The Supabase project's address, for sign-in |
| `SUPABASE_PUBLISHABLE_KEY` | The project's publishable key. The only key the browser gets |
| `OPENROUTER_API_KEY` | The OpenRouter key for the Copilot's model. Optional: without it, everything but the Copilot works, and the Copilot's panel says it isn't set up |
| `OPENROUTER_MODEL` | The Copilot's model, by its OpenRouter name. Optional: `openrouter/free` when it isn't set |

The browser gets `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` from the app, and the Copilot's model's name, and never any other setting. The OpenRouter key stays on the server. The tests ignore all five ([sign-in.md](sign-in.md), Test sign-in), so `npm run check` passes and never touches Supabase or OpenRouter whether `.env` has them or not.

Accountable needs an internet connection, for Supabase and for the Copilot's model. The tests don't.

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
| Sign-in | Supabase Auth, with the libraries the change's plan makes the case for |
| The Copilot's model | OpenRouter's chat completions API, with its tool calling, reached from the backend. No new library unless the Copilot's plan makes the case for one |

## Folders

Code is grouped by area of the product. Code that any area can use sits at the top level. Today there's one area, the CRM. Sign-in, search and the Copilot serve every area, so they're shared.

- **`frontend/`:** the React app (npm workspace).
  - Shared code sits at the top of `frontend/src/`: the page frame, the list of sections, the UI components, formatting, messages, the API client, the brand's colors, sign-in, the user menu and the search box.
  - The Copilot's panel, its conversation and the tools it runs are in `frontend/src/copilot/`. Each area's tools sit with that area, such as `frontend/src/crm/`, and are added to one list, so a new area adds its tools without changing the Copilot.
  - The CRM is in `frontend/src/crm/`.
- **`backend/`:** the FastAPI app.
  - Shared code sits at its top level: settings, the clock, the database connection, the migrations, the seed command, checking tokens, the users table and the test sign-in.
  - The Copilot's route, its instructions, the descriptions of its tools, the OpenRouter client and the test Copilot are in `backend/copilot/`. It doesn't touch the database.
  - The CRM is in `backend/crm/`: its tables, rules, queries, routes, search and sample data.
- **`render.yaml`:** how Render runs Accountable (Hosting, below).
- **`e2e/`:** the Playwright tests.
- **`scripts/`:** the Node scripts behind the npm commands.
- **`data/accountable.db`:** the local database file, ignored by git, used when `DATABASE_URL` isn't set. The `DATABASE_URL` setting points elsewhere: that's how the tests get a database of their own, and how the app reaches Supabase.

## Built to grow

Accountable will gain roles and permissions, and new areas such as products, quotes, invoices and bills, often built by several people or agents at once. These rules keep those changes as additions rather than rewrites:

- **Areas:**
  - A new area gets its own folders, next to `crm/`.
  - Anything two areas need moves to the shared top level.
- **Migrations:** every change to the tables is a new numbered migration. Migrations already merged are never edited.
- **Money:** amounts are stored as integer cents, in columns ending `_cents`, and never as floating-point numbers.
- **A portable database:**
  - The database is chosen by `DATABASE_URL`, and SQLite-only setup lives in one place in `backend/db.py`.
  - Queries use no SQLite-only functions. For example, figures by month use date ranges worked out in Python, not `strftime`.
  - Constraints are named by one naming rule, so migrations work the same on Postgres.
  - Searching ignores case the same way on both, for every letter ([search.md](search.md), Decisions).
  - Times are stored in UTC and shown in the browser's time zone. Dates such as close dates and follow-up dates are plain dates. "Today" is worked out in the browser's time zone ([activities.md](activities.md), Decisions).
- **Routes:** every route gets its database connection from one FastAPI dependency, and the signed-in person from another, in one place. A new route needs sign-in without anything more being written.
- **Colors** are named by role ([look-and-feel.md](look-and-feel.md), Colors). Each mode sets every role, so a new screen gets both modes for free.
- **Sections:** the top bar, the routes and the layout test all read one list of sections, so a new section is one entry.
- **Ports:** the dev and test ports come from settings, with the defaults below, so two copies of the repo can run their tests at once.
- **The Copilot's tools** call the API, never the database, so a new area's rules and checks apply to the Copilot as soon as its routes exist. Roles and permissions, when they come, will limit the Copilot the way they limit the person.

Left for later changes, because the structure above makes them additions:

- roles and permissions
- an owner on each record, separate from who added it
- changeable stages
- the tables' own search boxes on the server
- other currencies

## Commands

- **`npm run dev`:**
  - Needs Node.js and uv, installed once, as `docs/TECH_STACK.md` says.
  - Installs the npm packages and runs `uv sync` if they're missing, using only Node's built-in modules for this step. That needs an internet connection the first time only.
  - Needs `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` in `.env`. Without them it stops before starting anything, and says: "Sign-in needs SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY in .env. To try Accountable without them, run npm run dev:test."
  - Uses whatever `DATABASE_URL` says: Supabase's Postgres when it's set, `data/accountable.db` when it isn't. Either way, people sign in against Supabase.
  - Uses OpenRouter for the Copilot when `OPENROUTER_API_KEY` is set. Without it, everything else starts as usual, and the Copilot's panel says it isn't set up.
  - Starts the backend at `http://127.0.0.1:8000` and the frontend at `http://localhost:5173`, or the ports in `ACCOUNTABLE_API_PORT` and `ACCOUNTABLE_WEB_PORT`. The frontend passes `/api` requests to the backend. The backend brings the database up to date with the migrations as it starts.
  - Opens the browser at the dashboard.
  - Ctrl+C stops both.
- **`npm run dev:test`:** the same as `npm run dev`, but with the test sign-in instead of Supabase and the test Copilot instead of OpenRouter, on `data/accountable.db` whatever `.env` says. It needs no settings and never reaches Supabase or OpenRouter ([copilot.md](copilot.md), Test Copilot). ui-check uses it, and so can anyone trying Accountable without Supabase ([sign-in.md](sign-in.md), Test sign-in).
- **`npm run seed`:**
  - Brings the database up to date with the migrations.
  - On SQLite, warns "This replaces all your data with the sample data. Every change you've made will be lost. Type yes to continue:" and resets the data only after "yes". `npm run seed -- --yes` skips the question, for tests and scripts.
  - On Postgres, where the whole team's data is, warns "This replaces all the team's data in db.abcdefgh.supabase.co with the sample data. Every change anyone has made will be lost. Type the database's host name to continue:", naming the host in `DATABASE_URL`, and resets the data only after that host name is typed exactly. `--yes` doesn't skip this question.
  - Without a terminal to ask in, and without `--yes` on SQLite, `npm run seed` stops and changes nothing.
- **`npm run build`:** builds the frontend into `frontend/dist`, for `npm start`.
- **`npm start`:** runs Accountable the way Render does: the backend alone, serving the built frontend and the API from one address, `http://127.0.0.1:8000` on this computer or the port in `PORT`. It brings the database up to date with the migrations first. It uses the settings in `.env`, so on this computer it runs signed in against Supabase, as on Render.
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
  - **ui-check:** signs in to the app running with `npm run dev:test` as a test person, never with anyone's real password, then opens each page with the Playwright MCP server, including the sign-in screen, the user menu, the search list and the Copilot's panel with the test Copilot, at 1280 and 1920 pixels wide, saves a screenshot of each in `.playwright-mcp/ui-check/`, which git ignores, and reports what's broken or off-brand against the brand skill and this spec. It doesn't save, delete or move anything in the app. In the Copilot's panel it types only the test Copilot's questions, such as a move or "Pretend there's no key", and closes every card of changes with Cancel, never Confirm.

## Hosting

The team uses Accountable on the web, on Render's free plan, as one web service.

- `render.yaml`, in the repo, describes the service: how it's built (`npm run build` and the backend's packages) and started (`npm start`). It names the five settings but holds none of their values: they're entered in Render's dashboard.
- FastAPI serves the built frontend and the API from one address, the service's `onrender.com` address, over HTTPS. Any address outside `/api` gets the frontend's page, so a reload or a link to a deal opens it. An unknown address under `/api` gets a 404, once signed in.
- The migrations run when the service starts. The first start on an empty Supabase database loads the sample data.
- Render's health check asks for `/`, the frontend's page, which needs no sign-in.
- On the free plan, Render stops the service after 15 minutes with no visits, and the next visit waits about a minute while it starts again. Nothing is lost, since the data is in Supabase.

## API

JSON under `/api`. A request from someone who isn't signed in gets a 401 ([sign-in.md](sign-in.md), API). Bad input gets a 422 with a message for each field. A missing record gets a 404. Changing an entry Accountable wrote gets a 409.

Each area's requests are in its area file: [organizations.md](organizations.md), [contacts.md](contacts.md), [deals.md](deals.md), [pipeline.md](pipeline.md), [activities.md](activities.md), [dashboard.md](dashboard.md), [search.md](search.md), [copilot.md](copilot.md) and [sign-in.md](sign-in.md).

## Speed

- The list requests return all the rows a table needs in one response. The browser searches, sorts and pages them, so typing in the search box doesn't wait on the server.
- The dashboard and pipeline figures are worked out by the database, using the indexes listed with each table in the area files.
- The pipeline draws at most 25 cards a column until more are asked for ([pipeline.md](pipeline.md), Long columns). Drawing every card, over 500 with the large data set, made it the one page slower than a second on a slower computer.
- Checking a request's token adds no request to Supabase ([sign-in.md](sign-in.md), API).
- The target, with 3,000 of each kind of record: every request answers in under 300 milliseconds, searches included, and every page is drawn in under a second. The Copilot's turns are the exception: they wait on OpenRouter's model, which can take several seconds, so the panel shows each tool and "Working…" as it goes. The tools it runs are ordinary requests, and meet the target. On Render, the first visit after the service has stopped waits for it to start (Hosting, above).