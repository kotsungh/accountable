# Testing

Part of the spec. [`docs/spec.md`](../spec.md) is the summary of the whole product, with the index of every area file.

No test reaches Supabase or needs an internet connection, and none needs anyone's real password. The tests ignore the settings in `.env`, so `npm run check` passes the same with or without them, and CI needs no secrets ([sign-in.md](sign-in.md), Test sign-in).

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
  - Every page at 1280 and 1920 pixels wide, with screenshots saved for checking by eye, the sign-in screen and the open user menu and search list included.
  - No errors in the browser's console on any page.

Passing tests is necessary, but it isn't enough. Before a change is called done, someone uses it end to end in Chrome, the way a salesperson would, checking each screen it touches by eye at 1280 and 1920 pixels wide, in light and dark mode, with no errors in the browser's console.

A change to sign-in, the settings or hosting is also tried with the built app on this computer, with `npm run build` and `npm start`, signed in against Supabase, the way Render runs it.
