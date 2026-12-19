# Testing

Part of the spec. [`docs/spec.md`](../spec.md) is the summary of the whole product, with the index of every area file.

- **Vitest (frontend):** each page and component as a person uses it, with the server's answers stood in for at the network, so the tests don't depend on how the code is written:
  - Formatting money, dates and "3 days overdue".
  - The late, overdue and upcoming rules.
  - The pipeline totals after a move.
  - The client-side search.
  - Each page's lists, forms, field errors, deletes and messages, and what each sends to the server.
  - The pipeline's Move menu, the lost reason, a refused move going back, and the keyboard announcements.
  - A long pipeline column: its first 25 cards, "Show more", and a card moved below the cards shown staying in sight.
  - The board's order rules for a drop and for the arrow keys.
  - The dark mode toggle: light by default, switching both ways, its `aria-pressed` state, saving the choice, reading it back, and opening in light mode when local storage can't be read.
- **Coverage:** the Vitest and pytest tests each cover at least 80% of their code's lines, statements, functions and branches.
- **pytest (backend):**
  - Adding, editing and deleting each kind of record, and the checks on each field. A deal needs an organization. A contact doesn't, and neither does a deal without a main contact.
  - The delete counts, and that deleting does exactly what they say.
  - Every move rule: probability, position, close date, Won making the contact a customer with its entry, the Lost reason, and clearing the reason.
  - Entries Accountable wrote can't be edited or deleted.
  - The dashboard figures, against hand-worked answers for a small data set.
  - The follow-up windows around today.
  - The sample data counts, and that it's the same every time.
  - The seed command refuses without "yes".
  - The speed target with 3,000 of each record.
- **Playwright (end to end, in Chrome):** each everyday task, as a salesperson would do it:
  - Start, land on the dashboard and see sample data.
  - Add, search, sort, edit and delete on each table, then refresh.
  - Filter contacts by status.
  - Delete with the counts shown.
  - Drag a card between columns and within one, then refresh.
  - Move a card by keyboard only.
  - Give a lost reason and skip one.
  - Win a deal and see the contact become a customer.
  - Log a follow-up, see it on the dashboard and mark it done.
  - Switch to dark mode, reload and still see dark mode, then switch back to light mode.
  - Every page at 1280 and 1920 pixels wide, with screenshots saved for checking by eye.
  - No errors in the browser's console on any page.

Passing tests is necessary, but it isn't enough. Before a change is called done, someone uses it end to end in Chrome, the way a salesperson would, checking each screen it touches by eye at 1280 and 1920 pixels wide, in light and dark mode, with no errors in the browser's console.
