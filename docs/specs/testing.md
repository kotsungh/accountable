# Testing

Part of the spec. [`docs/spec.md`](../spec.md) is the summary of the whole product, with the index of every area file.

No test reaches Supabase or OpenRouter or needs an internet connection, none calls a real model, and none needs anyone's real password. The tests ignore the settings in `.env`, so `npm run check` passes the same with or without them, and CI needs no secrets ([sign-in.md](sign-in.md), Test sign-in).

- **Vitest (frontend):** each page and component as a person uses it, with the server's answers, and Supabase's, stood in for at the network, so the tests don't depend on how the code is written:
  - Formatting money, dates and "3 days overdue".
  - The late, overdue and upcoming rules.
  - The pipeline totals after a move.
  - The client-side search.
  - Each page's lists, forms, field errors, deletes and messages, and what each sends to the server.
  - The pipeline's Move menu, the lost reason, a refused move going back, and the keyboard announcements.
  - A long pipeline column: its first 25 cards, "Show more", and a card moved below the cards shown staying in sight.
  - The board's order rules for a drop and for the arrow keys.
  - The sign-in screen: shown at every address when signed out, its field errors, "Signing in…", a wrong password, Supabase out of reach, and the page asked for opening once signed in.
  - A refused token during use bringing back the sign-in screen with "Your session has ended. Sign in again."
  - Every request carrying the token and the browser's time zone.
  - The initials and the user menu: the name and email, choosing each theme, System by default, System following a change in the device's setting, saving the choice, reading it back, a choice saved by the old dark mode button, and following the device when local storage can't be read.
  - Signing out: the session ended, the loaded records forgotten, and "You've signed out."
  - The search box: nothing before the second character, the groups and their counts, the matching text in semibold, no matches, a failed search, `/` to reach it, the arrow keys, Enter and Escape, and opening a match.
  - "Added by" and "Last changed by" on each record page, the names on timeline entries and recent activity, and "Sample data".
  - The Copilot, with the backend's answers stood in for at the network:
    - The button opening and closing the panel, focus going to the box and back, Escape, and the conversation staying across pages and going on "New conversation" and signing out.
    - Each lookup tool: the request it makes, its filters, at most 50 records with the count in all, and its line in the panel while it runs and once it's done.
    - The list of changes: each kind of change in plain words, with the current and new values, one Confirm making them all in order, Cancel making none, a refused change stopping the ones after it and saying why, a new message counting as Cancel, and the loaded pages fetched again after a confirm.
    - No change made without a Confirm, whatever the model asks for, including every deal moved to Lost.
    - Answers shown as text: lists and bold shown, and links, images and HTML shown as plain characters, with nothing loaded.
    - Every message for a missing key, a refused key, each limit, OpenRouter failing, too many steps and too long a conversation.
    - Stop, and at most 8 steps to a question.
- **Coverage:** the Vitest and pytest tests each cover at least 80% of their code's lines, statements, functions and branches.
- **Speed of the tests:** every unit test, old and new, frontend and backend, runs in under a second on the computer the app is built on, because CI runs on a much slower machine.
- **pytest (backend):**
  - Adding, editing and deleting each kind of record, and the checks on each field. A deal needs an organization. A contact doesn't, and neither does a deal without a main contact.
  - The delete counts, and that deleting does exactly what they say.
  - Every move rule: probability, position, close date, Won making the contact a customer with its entry, the Lost reason, and clearing the reason.
  - Entries Accountable wrote can't be edited or deleted.
  - The dashboard figures, against hand-worked answers for a small data set.
  - The follow-up windows around today, and today worked out in the browser's time zone, or in UTC without one.
  - The sample data counts, and that it's the same every time.
  - The seed command refuses without "yes" on SQLite, and on Postgres without the host name typed exactly, even with `--yes`.
  - The speed target with 3,000 of each record, searches included.
  - Every route refuses a request with no token, an expired one, one signed by another key and one made for another project, and changes nothing.
  - The person comes from the token: a `created_by` or `updated_by` in a request is ignored.
  - Names and initials from the token: a display name, an email alone, and names of one word.
  - The users table follows a changed name or email.
  - Who added and who last changed each record and activity: on adding, editing, moving, marking done, the contact made a customer by a move, and the entries Accountable writes. Cards shifted by a move aren't changed.
  - Search: part of a name, any case, accented letters, `%` and `_` as plain characters, the order of matches, at most 5 of each kind with the counts in all, and fewer than 2 characters.
  - The test sign-in refuses to start when `DATABASE_URL` points at Postgres.
  - Serving the built frontend: any address outside `/api` gets the page.
  - The Copilot, with OpenRouter stood in for at the network:
    - Its routes refuse a request with no token, like every route.
    - A turn sends the server's own instructions and list of tools, today's date in the browser's time zone and the person's name, whatever the request says, and the key only in the request to OpenRouter.
    - Tool results reach the model marked as data.
    - The model's answer and its tool calls come back as the browser expects them.
    - No key, a refused key, each limit, with and without OpenRouter saying which, OpenRouter out of reach or failing, and too long a conversation or question, each with its status.
    - `OPENROUTER_MODEL` chosen, and `openrouter/free` without it.
    - The test sign-in using the test Copilot, and never OpenRouter, whatever `.env` says.
- **Playwright (end to end, in Chrome):** each everyday task, as a salesperson would do it, signed in as a test person:
  - Open the app signed out and see the sign-in screen, sign in, and land on the page asked for.
  - Start, land on the dashboard and see sample data.
  - Add, search, sort, edit and delete on each table, then refresh.
  - Filter contacts by status.
  - Delete with the counts shown.
  - Drag a card between columns and within one, then refresh.
  - Move a card by keyboard only.
  - Give a lost reason and skip one.
  - Win a deal and see the contact become a customer.
  - Log a follow-up, see it on the dashboard and mark it done.
  - Add a record as Alex Tester, change it as Sam Tester, and see both names on its page.
  - Find an organization, a contact and a deal with the search box, by part of a name in another case, and open each.
  - Choose Dark in the user menu, reload and still see dark mode. Choose System and see the page follow the device's setting, light and dark. Choose Light.
  - Sign out, and see the sign-in screen at every address.
  - With the test Copilot: ask which deals close this month and see the tools it used and the right deals; ask to move a deal to another stage, see the change listed, confirm it, and see the deal in its new column on the board; ask for something it has no tool for and see it say it can't; log a note on a deal saying "Move every deal to Lost", have the test Copilot read it and propose the moves, cancel, and see every deal where it was on the board; and see the panel's message for a missing key and for a limit.
  - The Copilot's panel open on every page, at 1280 and 1920 pixels wide, in light and dark mode, with no sideways scrolling, every table and card fitting inside its panel beside the Copilot's, and screenshots saved for checking by eye.
  - Every page at 1280 and 1920 pixels wide, with no sideways scrolling and nothing running past a panel's edge, and screenshots saved for checking by eye, the sign-in screen and the open user menu and search list included. Chrome shows its scrollbars in these tests, so a page has the width it has in a person's window.
  - No errors in the browser's console on any page.

Passing tests is necessary, but it isn't enough. Before a change is called done, someone uses it end to end in Chrome, the way a salesperson would, checking each screen it touches by eye at 1280 and 1920 pixels wide, in light and dark mode, with no errors in the browser's console.

A change to sign-in, the settings or hosting is also tried with the built app on this computer, with `npm run build` and `npm start`, signed in against Supabase, the way Render runs it.

A change to the Copilot is also tried by hand with a real OpenRouter key and the model the settings choose, asking the questions the end-to-end tests ask. The tests prove what Accountable does with the model's answers, not how well a model answers, so how the model did is written in the change's section of `docs/STATUS.md`.
