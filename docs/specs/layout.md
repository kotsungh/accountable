# Layout and shared behavior

Part of the spec. [`docs/spec.md`](../spec.md) is the summary of the whole product, with the index of every area file.

What every page shares: the top band and the dark mode toggle, the addresses, and how tables, forms, dialogs, messages, deleting and the keyboard work everywhere. Each area's own table, page and form are in its area file. Colors and fonts are in [look-and-feel.md](look-and-feel.md).

## Layout

- A Midnight band, 64 pixels tall, runs across the top of every page. It holds the Accountable wordmark on the left, then the five sections: Dashboard, Organizations, Contacts, Deals and Pipeline. Section names are Sea Mist. The current section is white, on a pale pill. Today's date sits on the right, followed by the dark mode toggle. A top bar leaves the full width for the pipeline's six columns.
- The dark mode toggle is an icon button in Sea Mist, white on hover: a moon in light mode and a sun in dark mode. Its name for screen readers is always "Dark mode", and it reports whether dark mode is on with `aria-pressed`. A tooltip says "Switch to dark mode" or "Switch to light mode". The whole page changes at once, without a reload, and keeps its place, its open dialog and its typing.
- Below it is the page heading, with the page's main action on the right, such as "New deal".
- Pages fill the window from 1280 to 1920 pixels wide, with 32 pixels of padding on each side. At 1280 pixels, the six pipeline columns are each about 190 pixels wide, with no sideways scrolling.
- Adding and editing happen in a dialog over the page, so the table or record stays in view behind it.
- A short message confirms each save and delete, such as "Deal saved", and disappears after a few seconds.
- If the server can't be reached, a banner says "Can't reach Accountable's server. Check that it's still running." and offers "Try again".

## Light and dark mode

- Light mode is the default. The choice of mode is kept in the browser's local storage, under `accountable.theme`, and not on the server, so it needs no table or migration. Once sign-in arrives it can move to a per-user setting. If local storage can't be read, the app opens in light mode and the toggle still works until the page is reloaded.
- The saved mode is applied before the page first draws, so reloading in dark mode never flashes light first.

The colors of each mode are in [look-and-feel.md](look-and-feel.md).

## Addresses

| Address | Page |
|---|---|
| `/` | Dashboard |
| `/organizations` and `/organizations/:id` | Organizations table, one organization |
| `/contacts`, `/contacts?status=lead` and `/contacts/:id` | Contacts table, filtered, one contact |
| `/deals` and `/deals/:id` | Deals table, one deal |
| `/pipeline` | Pipeline board |

## Tables

Tables show 50 rows per page. Search, sort and paging happen in the browser, so they answer instantly.

All three tables, Organizations, Contacts and Deals, work the same way, with TanStack Table:

- A search box filters as you type. It ignores case and matches any part of the searched columns.
- Clicking a column heading sorts by it, and clicking again reverses the order. An arrow shows which column is sorted, and in which direction. The tables start sorted by name, A to Z.
- 50 rows per page, with Previous and Next and "Showing 1–50 of 312".
- Clicking a row's name opens its page. Each row has Edit and Delete buttons.
- A "New organization", "New contact" or "New deal" button opens the form.
- When the search finds nothing, the table says so: "No contacts match "acme"."

Each table's columns, and the columns its search covers, are in [organizations.md](organizations.md), [contacts.md](contacts.md) and [deals.md](deals.md).

## Forms

Each form's fields are in its area file.

- Errors show under each field in plain words, such as "Enter a name" and "Choose an organization".
- The server checks every field too and returns the same messages, and the form shows them.
- "Save" stays available. Pressing Enter in a single-line field saves.

## Deleting

Before anything is deleted, the server reports what will happen to the linked records, and the confirm dialog shows it. Each kind of record's message is in its area file: [organizations.md](organizations.md), [contacts.md](contacts.md) and [deals.md](deals.md).

Parts with a count of zero are left out.

## Keyboard and accessibility

- Every action can be reached with Tab and done with Enter or Space. The focus ring is always visible, in both modes.
- The dark mode toggle is a button like any other: Tab reaches it, Enter or Space switches the mode, and focus stays on it.
- Dialogs keep focus inside them while open. Escape closes them, and focus goes back to the button that opened them.
- Table headings are buttons that sort with Enter, and they announce the sort order (`aria-sort`).
- The pipeline by keyboard is in [pipeline.md](pipeline.md), Keyboard.
- Messages, such as "Deal saved", are announced through a live region.
- Form fields have visible labels, and their errors are linked to them.
