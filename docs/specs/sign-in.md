# Sign-in and people

Part of the spec. [`docs/spec.md`](../spec.md) is the summary of the whole product, with the index of every area file.

Everyone on the team signs in with their email and password before they see anything, and works on the same data. Every organization, contact, deal and activity shows who added it. The menu under a person's initials, which holds the theme and signing out, is in [layout.md](layout.md), Layout.

## Decisions

- Sign-in uses Supabase Auth, with an email and a password. There's no sign-up page, no password reset and no other way to sign in, such as Google or a magic link. People are added, removed and given a new password in Supabase's dashboard, by whoever runs Accountable.
- There are no roles or permissions: everyone who can sign in can do everything, including editing and deleting what others added.
- The browser holds only Supabase's publishable key, never a secret one.
- The backend checks the token on every request to `/api`, and takes the person from it, never from what the request says. A `created_by` or `updated_by` sent in a request is ignored.
- A person's name is the display name set on their user in Supabase: `display_name` in its `user_metadata`. Without one, it's the part of their email before the @, such as `maria.lopez`.
- A person's initials are the first letters of the first and last words of their name, in capitals. Words are split at spaces, dots, hyphens and underscores, so "Maria Lopez" and `maria.lopez` are both "ML". A name of one word gives one letter.
- A name changed in Supabase shows in Accountable once the person's token is next renewed, within the hour, or when they next sign in. Records point at the person, not at their name, so every record they added shows the new name.
- Records from the sample data were added by no one, and show "Sample data" where a name would be.

## Data

### users

Accountable's own list of the people who've used it, so that records can name them. It's brought up to date from each request's token: a person appears the first time they use Accountable, and their email and name follow any change made in Supabase.

| Column | Type | Rules |
|---|---|---|
| auth_id | text | Their user id in Supabase Auth. Unique |
| email | text | From the token |
| name | text | Worked out from the token by the rule above |

Someone removed in Supabase can't sign in any more, but stays in this table, so the records they added still name them.

### Who added and changed each record

The organizations, contacts, deals and activities tables each have two more columns:

| Column | Type | Rules |
|---|---|---|
| created_by | integer | Optional, links to users. Who added it. Empty for the sample data |
| updated_by | integer | Optional, links to users. Who last changed it. Empty until someone changes it |

The server sets both from the request's token, together with `created_at` and `updated_at`.

- Editing a record changes it. So does moving a deal, to another stage or within its column, and marking a follow-up done.
- A change made through the Copilot is made by the person who confirmed it, through the same API, so it's recorded the same way as one made on a page ([copilot.md](copilot.md)).
- When a move to Won makes the main contact a customer, the contact is changed by the person who moved the deal.
- When a deal moves, the other cards that shift to make room aren't changed.
- An entry Accountable writes, such as "Moved from Proposal to Negotiation", is added by the person whose action wrote it.
- Records in a local SQLite file from before this change have no `created_by` either, so they also show "Sample data".

## Screens

### Sign-in screen

- Signed out, every address shows the sign-in screen in place of its page. Once signed in, the page at that address opens, so a link to a deal still leads to the deal.
- The Midnight band runs across the top, with only the wordmark. Under it, in the middle of the page, is a panel 400 pixels wide, holding:
  - the heading "Sign in", in the page heading's size;
  - a line in Instrument Serif, in muted ink: "Your team's customers and sales, in one place."
  - an Email field and a Password field, which the browser's password manager can save and fill;
  - the main button, "Sign in", the full width of the panel;
  - in small muted text: "Accounts are set up by whoever runs Accountable. Ask them if you can't sign in."
- Focus starts in the Email field. Pressing Enter in either field signs in.
- Errors show under the fields in plain words: "Enter your email" and "Enter your password".
- While Supabase answers, the button reads "Signing in…" and can't be pressed again.
- If the email and password don't match an account, a message above the button says "That email and password don't match an account." The email stays, and the password is emptied and takes focus.
- If Supabase can't be reached, the message says "Can't reach the sign-in service. Check your internet connection and try again."
- Both messages use the field errors' color and are announced to screen readers.
- After signing out, the panel says "You've signed out." above the fields, in muted ink. After a session ends on its own, it says "Your session has ended. Sign in again."
- The screen follows the theme, like every page.

### Staying signed in

- Signing in lasts until the person signs out on that browser. The browser keeps the session and renews its token before it runs out, so a reload, a new tab or a new day doesn't ask again.
- If the server refuses a request because the token is no longer good, for example because the person was removed in Supabase, the sign-in screen shows at once, saying "Your session has ended. Sign in again." Anything not yet saved, such as an open form, is lost.
- Signing out, from the menu under the initials, ends the session in this browser, forgets every record the browser has loaded, and shows the sign-in screen.

### Who added it

- Each organization, contact and deal page shows a line in small muted text under its header: "Added by Maria Lopez on Jan 12, 2027".
- Once someone has changed the record, the line goes on: "Added by Maria Lopez on Jan 12, 2027. Last changed by Sam Okafor 2 hours ago." Recent times read as elsewhere, in lower case after the name: "just now", "2 hours ago" or "yesterday". Older ones read as a date: "Last changed by Sam Okafor on Dec 14".
- For a record from the sample data, the line reads "Added with the sample data on Jan 12, 2027", followed by who last changed it, if anyone has.
- Timeline entries and the dashboard's recent activity show who added each entry ([activities.md](activities.md) and [dashboard.md](dashboard.md)).

## Test sign-in

The end-to-end tests and the ui-check subagent sign in without anyone's real password and never reach Supabase. CI needs no secrets.

- When the backend starts with `ACCOUNTABLE_TEST_SIGN_IN=1`, it stands in for Supabase Auth itself. The sign-in screen talks to the backend instead of Supabase, and the backend signs tokens with a key it makes each time it starts, which it then trusts instead of Supabase's keys.
- The test sign-in knows two invented people: Alex Tester, `alex@tester.example`, and Sam Tester, `sam@tester.example`. Both use the password `test-sign-in`, which is written in the repo, since it opens nothing but a test database.
- With the test sign-in, the backend ignores SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY, and it refuses to start if DATABASE_URL points at Postgres. It also ignores OPENROUTER_API_KEY and OPENROUTER_MODEL: the Copilot uses a scripted stand-in for the model and never reaches OpenRouter ([copilot.md](copilot.md), Test Copilot). So the test sign-in can never reach the team's data, or run on Render.
- `npm run test:e2e` starts the app this way, on its own database. So does `npm run dev:test`, for ui-check and for trying Accountable without Supabase ([platform.md](platform.md), Commands).
- The backend's unit tests make tokens with a test key of their own. The frontend's unit tests stand in for Supabase at the network.

## API

The API's conventions are in [platform.md](platform.md), API.

- Every request to `/api` needs a token, as `Authorization: Bearer <token>`. A request with no token, or with one that's expired, signed by another key or made for another Supabase project, gets a 401, "Sign in to continue.", and changes nothing.
- The server checks each token itself, against Supabase's public signing keys, which it fetches when it first needs them and keeps. So checking a token adds no request to Supabase.
- Every organization, contact, deal and activity the API returns carries the names of who added it and who last changed it, empty for no one, and when.

| Request | What it does |
|---|---|
| `GET /api/me` | The signed-in person: their name, initials and email |
