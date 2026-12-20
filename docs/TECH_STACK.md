This project will use the following high level technical stack:

1. Node.js 26, the current LTS (24 or later works) / TypeScript for the frontend, using React and Vite, in `frontend/`
2. Python 3.12 for the backend using uv, with FastAPI, in `backend/`, with `pyproject.toml` and `uv.lock` at the repo root

The frontend gets its data from the backend's JSON API. The backend keeps the data in Postgres on Supabase, or in a local SQLite file when `DATABASE_URL` isn't set, using SQLAlchemy Core with no raw SQL (psycopg reaches Postgres), and fills it with the sample data when the database is new. The tests always use SQLite.

Prefer popular, well-supported libraries to custom code, such as for the data tables, the charts and the drag-and-drop pipeline. Don't hand-roll what a mature library does well.

Supabase provides sign-in (Supabase Auth, through `@supabase/auth-js` in the browser) and the database. The backend checks each token itself with PyJWT. The Copilot's model comes from OpenRouter, whose chat completions API the backend reaches with Python's own `urllib.request`: the key stays on the server, and the browser runs the Copilot's tools through the same API as the pages. The five settings are `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `OPENROUTER_API_KEY` and `OPENROUTER_MODEL` (`openrouter/free` when it isn't set), kept out of git (see `.env.example`). The app runs on Render's free plan as one web service, described in `render.yaml`: FastAPI serves the built frontend and the API.

Accountable supports the current version of Google Chrome. Other browsers come later.

Setup is installing Node.js (24 or later) and uv once. The first `npm run dev` installs the app's packages itself. The app needs an internet connection, for Supabase and the Copilot's model. `npm run dev:test` and the tests don't: they use the backend's own test sign-in and test Copilot. The fonts come with the app from the `@fontsource` npm packages, not from Google's servers.

Commands are npm scripts in a `package.json` at the repo root, with `frontend/` as an npm workspace, so they work the same on Mac, Linux and Windows:

- `npm run dev` starts the backend and the frontend together, signed in against Supabase
- `npm run dev:test` does the same with the test sign-in, and needs no settings
- `npm run build` and `npm start` run the app the way Render does
- `npm test` runs all the tests and fails if any test fails
- `npm run check` runs the formatters, linters, type checkers, the secrets scan and all the tests, and fails if any of them fails
- `npm run seed` resets the database to the sample data

Git hooks come from lefthook, an npm dev dependency set up in `lefthook.yml`. Claude Code's hooks are Node scripts in `.claude/hooks/`, set up in `.claude/settings.json`.

`docs/STATUS.md` says how to run the app. `README.md` is the course's own guide, so leave it as it is.

Testing will cover:

1. Unit tests for the frontend, using Vitest
2. Unit tests for the backend, using pytest
3. End-to-end tests of the whole app in a browser, in `e2e/`, using Playwright Test (`@playwright/test`) with the installed Google Chrome. They start the app themselves, so `npm test` needs nothing else running.

The tests use a database of their own, so running them never changes your data.
