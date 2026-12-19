# Plan: sign-in, search and a user menu

How `intent.md` gets built. The spec files for this change are already written (`docs/spec.md`, and `sign-in.md`, `search.md`, `layout.md`, `platform.md`, `testing.md` and the area files in `docs/specs/`), so this plan covers the code.

## Files that change

The files are grouped into five parts. Each file belongs to exactly one part, so each part can be built by a different agent without two of them editing the same file. The parts depend on each other only through the interfaces under "Agreed before the parts start". Files marked (new) don't exist yet.

### Part 1: sign-in on the server, the database and hosting (phase 1)

Backend:

- `pyproject.toml`, `uv.lock`: three new packages (see "New dependencies" under Risks).
- `backend/settings.py`: `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `ACCOUNTABLE_TEST_SIGN_IN`, `PORT`, where the built frontend is, and whether the database is Postgres.
- `backend/db.py`: Postgres through psycopg, accepting the `postgresql://` URL Supabase gives. In the SQLite-only setup, a `lower` that handles every letter, the way Postgres's does, so search ignores case for "É" on both.
- `backend/clock.py`: today's date and local times in the time zone the request sent (`X-Time-Zone`), or in UTC without one or with one it doesn't know.
- `backend/auth.py` (new): checks the token against Supabase's public signing keys, fetched once and kept, or against the test sign-in's key. Checks expiry and project. Gives every route the signed-in person through one dependency, `CurrentPerson`. Refuses with 401, "Sign in to continue."
- `backend/users.py` (new): the users table, keeping it up to date from each token, the name and initials rules, and `GET /api/me`.
- `backend/test_sign_in.py` (new): the test sign-in. It makes a signing key on start, knows Alex Tester and Sam Tester, and answers the few Supabase Auth requests the sign-in screen makes: sign in, renew, who am I and sign out. It refuses to start when `DATABASE_URL` is Postgres.
- `backend/main.py`: sign-in required on every `/api` router, including the testing routes. Adds `GET /api/sign-in-config`, which tells the browser where to sign in and gives the publishable key. Adds an `/api` catch-all that answers 404 once signed in. Serves the built frontend, with any address outside `/api` getting its page. Mounts the test sign-in when `ACCOUNTABLE_TEST_SIGN_IN=1`.
- `backend/migrations/versions/0002_users.py` (new): the users table.
- `backend/seed.py`: on Postgres, asks for the database's host name, and `--yes` doesn't skip that. SQLite is unchanged.
- `backend/tests/conftest.py`: tests always use SQLite. The path that used an outside `DATABASE_URL` goes, since it would empty the team's data. Adds a test signing key, made once per run. `client` is signed in as a test person by default. Adds `api.as_person(...)` and a signed-out client.
- `backend/tests/test_migrations.py`: compares the users table too.
- `backend/tests/test_auth.py`, `test_users.py`, `test_test_sign_in.py`, `test_serving.py` and `test_clock.py` (all new). Also `test_seed.py` and `test_db.py`.

Scripts, settings and hosting:

- `scripts/env.mjs` (new): reads `.env` with Node's own `process.loadEnvFile`, and lists the three settings the tests must never see.
- `scripts/dev.mjs`: stops with the spec's message when the Supabase settings are missing. With `--test`, it uses the test sign-in on `data/accountable.db`, whatever `.env` says.
- `scripts/start.mjs` (new): `npm start`. Loads `.env` and runs the migrations, then the backend alone on `PORT`. It binds to 127.0.0.1 on this computer and 0.0.0.0 on Render.
- `scripts/seed.mjs` (new): loads `.env`, then runs `backend.seed` in the terminal.
- `scripts/steps.mjs`: runs every test step with the three settings removed from its environment.
- `package.json`: `dev:test`, `build`, `start`, and `seed` through `scripts/seed.mjs`.
- `e2e/playwright.config.ts`: the backend starts with `ACCOUNTABLE_TEST_SIGN_IN=1` and without the three settings.
- `.env.example` (new), `render.yaml` (new). `.gitleaks.toml` changes only if gitleaks flags the test password, and then narrowly.

### Part 2: who added and changed each record (phase 1)

Backend:

- `backend/migrations/versions/0003_who_added.py` (new): `created_by` and `updated_by` on organizations, contacts, deals and activities, linked to users.
- `backend/crm/tables.py`: the same columns.
- `backend/crm/rules.py`: sets `updated_by` on an edit, a move (only the deal moved, not the cards that shift), a contact made a customer by a move to Won, and a follow-up marked done. Sets `created_by` on the entries Accountable writes. Works out today through `clock`, not the server's own time zone.
- `backend/crm/queries.py`: joins users for the names of who added and who last changed each record, on rows, record pages, timelines and recent activity.
- `backend/crm/schemas.py`: `created_by_name` and `updated_by_name` on everything returned. A `created_by` or `updated_by` sent in a request is ignored.
- `backend/crm/routes/organizations.py`, `contacts.py`, `deals.py`, `activities.py`, `pipeline.py`: take `CurrentPerson` and pass the person's id on.
- `backend/tests/crm/test_who_added.py` (new). The other CRM tests change only where a response's shape does.

Frontend:

- `frontend/src/crm/types.ts`, `frontend/src/test/fixtures.ts`: the new fields.
- `frontend/src/crm/components/AddedBy.tsx` (new), with its test: "Added by … on …. Last changed by … 2 hours ago.", and "Added with the sample data on …".
- `frontend/src/crm/pages/OrganizationPage.tsx`, `ContactPage.tsx`, `DealPage.tsx`, and their tests.
- `frontend/src/crm/components/Timeline.tsx`, `frontend/src/crm/dashboard/RecentActivity.tsx`, `CrmDashboard.test.tsx`: the name on each entry, or "Sample data".
- `frontend/src/crm/crm.css`.
- `e2e/who-added.spec.ts` (new).

### Part 3: the sign-in screen and the session (phase 1)

- `frontend/package.json`, `package-lock.json`: `@supabase/auth-js`.
- `frontend/src/auth/session.ts` (new): reads `/api/sign-in-config`, makes the Supabase Auth client, and handles signing in and out, the current token, and the session ending.
- `frontend/src/auth/SignInScreen.tsx` (new), `sign-in.css` (new), `SignInScreen.test.tsx` (new).
- `frontend/src/auth/RequireSignIn.tsx` (new): shows the sign-in screen in place of the page until there's a session. On sign-out, it forgets every loaded record.
- `frontend/src/auth/useMe.ts` (new): `GET /api/me`, for the user menu.
- `frontend/src/api/client.ts`, `client.test.ts`: every request carries the token and `X-Time-Zone`. A 401 ends the session with "Your session has ended. Sign in again."
- `frontend/src/App.tsx`: the frame goes inside `RequireSignIn`.
- `frontend/src/main.tsx`: only if the query client needs to know about sign-out.
- `frontend/src/test/render.tsx`, `setup.ts`, `session.ts` (new): the fake server also stands in for Supabase, by full address. `renderApp` is signed in unless a test asks otherwise, and the session is cleared between tests, so the existing page tests don't change.
- `e2e/helpers.ts`: every test signs in through the test sign-in. Adds `signInAs(page, 'alex' | 'sam')` and a signed-out page. `resetData` sends a token.
- `e2e/sign-in.spec.ts` (new).

### Part 4: search (phase 2)

- `backend/crm/search.py` (new): the query and its response. It matches part of the name ignoring case, with `%` and `_` escaped, and returns up to 5 of each kind with the counts in all, in the spec's order.
- `backend/crm/routes/search.py` (new): `GET /api/search`.
- `backend/crm/router.py`: includes it.
- `backend/tests/crm/test_search.py` (new), `backend/tests/crm/test_speed.py` (adds search to the 3,000-record target).
- `frontend/src/search/SearchBox.tsx` (new), `api.ts` (new), `search.css` (new, imported by the component), `SearchBox.test.tsx` (new): the combobox, its groups, the matching text in semibold, the 200 ms pause, `/` to reach it, and the keyboard.
- `frontend/src/styles/palette.css`, `tokens.css`: the search field's colors on Midnight, as roles.

### Part 5: the top band and the user menu (phase 3)

- `frontend/index.html`: the early script applies Light, Dark or System before the first draw. Without a choice, it follows the device.
- `frontend/src/lib/theme.ts`, `theme.test.ts`: three choices, System by default, following a change in the device's setting. Reads the old button's saved choice, and copes with local storage that can't be read.
- `frontend/src/components/UserMenu.tsx` (new), `UserMenu.test.tsx` (new): the initials button, the name and email, Theme and Sign out. It uses `useMe()` and `signOut()` from Part 3.
- `frontend/src/components/TopBar.tsx`, `TopBar.test.tsx`: the search box from Part 4, today's date, and the initials.
- `frontend/src/components/ThemeToggle.tsx` and `ThemeToggle.test.tsx`: deleted.
- `frontend/src/styles/components.css`: the band's right end, the initials and the menu. The toggle's styles go.
- `e2e/theme.spec.ts` (rewritten for the menu), `e2e/layout.spec.ts` (screenshots, now including the sign-in screen, the open menu and the search list), `e2e/search.spec.ts` (new), `e2e/user-menu.spec.ts` (new).

### Not in a part: the lead's files

At the end, after the parts: `docs/STATUS.md`, `docs/TECH_STACK.md` (which still says the app runs locally), and any spec file whose decision changed while building.

### Agreed before the parts start

- **Backend:**
  - `backend.auth.CurrentPerson` gives a person with `id`, `name`, `email` and `initials`.
  - `backend.users.users` is the users table (`id`, `auth_id`, `email`, `name`).
  - `clock.today()` and `clock.local_date(at)` use the request's time zone.
- **API:** every record and activity carries `created_by_name`, `created_at`, `updated_by_name` and `updated_at`. A name is `null` for no one.
- **Frontend:** `useMe()` returns `{ name, initials, email }`, `signOut()` returns a promise, and `<SearchBox />` takes no props.
- **End-to-end:** `signInAs(page, 'alex' | 'sam')`, and the `test` fixture in `e2e/helpers.ts` signs in as Alex by default.

## Order of work

### Phase 1: sign-in and the database

1. Settle the open questions under Risks with the person: the routes that need no token, and the new dependencies.
2. Part 1, first steps, alone: settings, `db.py` and the Postgres driver, then the users table and migration `0002`, then `auth.py`, `CurrentPerson` and the signed-in `conftest.py`. Parts 2 and 3 are built against these.
3. Part 1 finishes, alongside Parts 2 and 3:
   - Part 1: the test sign-in, the time zone in `clock.py`, the seed's host-name question, the scripts (`dev:test`, `start` and `seed`), serving the built frontend, and `render.yaml`.
   - Part 2: migration `0003`, the rules and queries, then the record pages, timelines and recent activity.
   - Part 3: the session and the API client, then the sign-in screen, then the test helpers in Vitest and Playwright.
4. Phase check:
   - `npm run check`, with and without the settings in `.env`.
   - By hand: `npm run dev` against Supabase. The first start loads the sample data. Sign in with a real account and see your name on a record you add.
   - By hand: `npm run seed` on Postgres asks for the host name.

### Phase 2: search

5. Part 4: the backend search and its tests, then the search box and its tests. The box is built here and goes into the band in phase 3. Part 5 owns `TopBar.tsx`, so it's edited once.
6. Phase check: `npm run check`. By hand against Supabase, search for "émile" to see "Émile", and use `GET /api/search` in the browser.

### Phase 3: the user menu

7. Part 5: the theme (`index.html` and `theme.ts`), then `UserMenu`, then `TopBar` with the search box and the initials, then the end-to-end tests for the menu, the theme, search and signing out, and the screenshots.
8. Phase check:
   - `npm run check`.
   - ui-check against `npm run dev:test`.
   - By eye in Chrome, at 1280 and 1920 pixels wide, light and dark, with no console errors.
   - `npm run build` and `npm start` signed in against Supabase.
   - Deploy to Render from `render.yaml` and sign in at its `onrender.com` address.
9. The lead updates `docs/STATUS.md` and `docs/TECH_STACK.md`, and writes into the spec any decision that changed.

## Risks

- **Routes that need no token.** `sign-in.md` says every request to `/api` needs one. Four routes can't have one, because they're needed to sign in at all or to see whether the server is up: `GET /api/health` (the server banner and `npm run dev` use it), `GET /api/sign-in-config` (the browser needs it before anyone has signed in), the test sign-in's own routes, and `/`, which serves the page itself. I'll ask the person before building, then write the exceptions into `sign-in.md`, API.
- **New dependencies.** Each needs the person's agreement before it's added:
  - `PyJWT[crypto]`: checks Supabase's tokens, which are signed with a public key, keeps that key, and signs the test sign-in's tokens.
  - `psycopg[binary]`: SQLAlchemy needs a driver to reach Postgres.
  - `tzdata`: Python's time zones come from the system, and Windows has none.
  - `@supabase/auth-js`: Supabase's own sign-in client, without the database, storage and realtime parts of `supabase-js`. It keeps the session, renews the token before it runs out, and keeps tabs in step. Writing that by hand would mean writing that session handling ourselves, with its edge cases.
- **The test sign-in copies part of Supabase Auth's API.** A new version of `auth-js` could ask for something the stand-in doesn't answer. The version gets pinned, and the end-to-end tests would catch a change.
- **The tests touching the team's data.** Today `conftest.py` uses any Postgres `DATABASE_URL` and empties its tables. That path goes, and `scripts/steps.mjs` and the Playwright config remove the three settings. The test sign-in refuses Postgres. The Playwright fixture already fails any request that leaves the computer, so it fails any call to Supabase.
- **Ignoring case the same way on both databases.** SQLite's `lower` changes only A to Z, so `db.py` swaps in one that handles every letter. Postgres's `lower` depends on the database's locale, and no test reaches Postgres, so "émile" gets checked on Supabase by hand. If Supabase's locale gets it wrong, the fallback is a stored lower-case copy of each name. That's a bigger change, and I'd ask the person first.
- **Reaching Supabase from Render.** Supabase's direct database address has only an IPv6 address, and Render's free plan has no IPv6. `DATABASE_URL` must be the session pooler's address. The transaction pooler would break psycopg's prepared statements. `.env.example` and `docs/STATUS.md` say which address to use.
- **Postgres behaving differently from SQLite.** For example, sample data written with its own ids would leave Postgres's id counters behind, and the next record added would collide. The first run against Supabase, in phase 1, is the check. Anything that turns up gets a unit test where SQLite can show it.
- **Building on Render.**
  - The service needs both Node, for the build, and Python, to run.
  - `NODE_ENV=production` would skip Vite, which is a dev dependency, so the build uses `npm ci --include=dev`.
  - On Render, the app must listen on 0.0.0.0 and on `PORT`.

  This is checked when the service is first deployed, in phase 3.
- **The time zone.** Render runs in UTC, so anything that works out today with the server's own clock would be wrong for the team. Every "today" goes through `clock`. Part 2 changes the two places in `rules.py` that use the server's time zone.
- **Existing tests suddenly signed out.** The signed-in defaults in `conftest.py`, `render.tsx` and `e2e/helpers.ts` keep the current tests as they are. Each part runs the whole suite, not just its own tests.
- **Unit test speed.** The signing key is made once per run, never fetched over the network in tests, and the users table is updated in the same request. No unit test waits on the 200 ms search pause: they use fake timers.
- **A 401 before a 404.** An unknown `/api` address signed out must get a 401, not a 404, hence the catch-all route.
- **gitleaks.** The test password and token-shaped strings in tests may be flagged. Any allowance names those exact strings, and never a real key.

## Proof

### pytest (backend)

- **Tokens:** every route refuses a request with no token, an expired one, one signed by another key and one made for another project, and changes nothing. The four token-free routes answer without one. An unknown `/api` address gets a 401 signed out and a 404 signed in.
- **The person comes from the token:** a `created_by` or `updated_by` in a request is ignored.
- **Names and initials:** a display name, an email alone, a one-word name, and "maria.lopez" giving "ML". `GET /api/me`.
- **The users table** follows a changed name or email, and a person appears the first time they use Accountable.
- **Who added and who last changed** each record and activity: on adding, editing, moving, marking done, the contact made a customer by a move to Won, and the entries Accountable writes. Cards that shift aren't changed. Sample data has neither.
- **The test sign-in:** signs in Alex and Sam with `test-sign-in`, refuses a wrong password, renews a token, and refuses to start on Postgres.
- **The time zone:** today in the zone sent, and UTC without one or with an unknown one, around midnight.
- **Search:** part of a name, any case, accented letters, `%` and `_` as plain characters, starts-with first then A to Z, at most 5 of each kind with the counts in all, fewer than 2 characters, and the second lines.
- **Speed:** search answers in under 300 ms with 3,000 of each record.
- **Seed:** on Postgres, it refuses without the host name typed exactly, even with `--yes`. SQLite is as before.
- **The database:** migrations build exactly the tables, `users` included. The Postgres URL is accepted. SQLite's `lower` handles "É".
- **Serving:** any address outside `/api` gets the built page.

### Vitest (frontend)

- **The sign-in screen:**
  - It shows at every address when signed out, and the page asked for opens once signed in.
  - Field errors, "Signing in…", a wrong password, and Supabase out of reach.
  - "You've signed out." and "Your session has ended. Sign in again."
- **The API client:** every request carries the token and the time zone. A 401 during use brings back the sign-in screen.
- **Signing out:** the session ends, the loaded records are forgotten, and the sign-in screen shows.
- **"Added by" and "Last changed by"** on each record page, the names on timeline entries and recent activity, and "Sample data".
- **The search box:**
  - Nothing shows before the second character.
  - The groups with their counts, the matching text in semibold, no matches, and a failed search.
  - `/` reaches it. The arrow keys, Enter and both Escapes work, and the number of matches is announced.
  - Opening a match empties the box.
- **The theme:** System by default and following the device's setting, saving and reading back each choice, the old button's saved choice, and local storage that can't be read.
- **The user menu:** the initials with their name for screen readers and tooltip, the name and email, the ticked theme, the keyboard, and focus going back to the initials.
- **Coverage** stays at 80% or more on lines, statements, functions and branches, on both sides.

### Playwright (end to end, in Chrome, through the test sign-in)

- **`sign-in.spec.ts`:** open the app signed out at a deal's address, see the sign-in screen, sign in, and land on the deal. A wrong password shows its message.
- **`who-added.spec.ts`:** add a record as Alex Tester, change it as Sam Tester, and see both names on its page. A sample record shows "Added with the sample data".
- **`search.spec.ts`:** find an organization, a contact and a deal by part of a name in another case, and open each. `/` reaches the box.
- **`user-menu.spec.ts`:** the menu shows the name and email, Sign out shows the sign-in screen at every address, and back reaches nothing.
- **`theme.spec.ts`:**
  - Choose Dark, reload, and it's still dark, with no light flash.
  - Choose System, and the page follows the emulated device setting, light and dark.
  - Choose Light.
- **`layout.spec.ts`:** every page at 1280 and 1920 pixels wide, with screenshots of the sign-in screen, the open user menu and the search list.
- **Every test** fails on a console error or on any request that leaves the computer, so none reaches Supabase.
- **The existing tests** pass unchanged, signed in as Alex Tester.

### By hand

- Each phase's check, under Order of work.
- At the end: ui-check, and a run-through as a salesperson in Chrome at 1280 and 1920 pixels, light and dark.
- `npm run build` and `npm start` against Supabase.
- The deploy to Render.
