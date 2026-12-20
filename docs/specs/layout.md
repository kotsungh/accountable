# Layout and shared behavior

Part of the spec. [`docs/spec.md`](../spec.md) is the summary of the whole product, with the index of every area file.

What every page shares: the top band and the menu under the person's initials, light and dark mode, the addresses, several people working at once, and how tables, forms, dialogs, messages, deleting and the keyboard work everywhere. Each area's own table, page and form are in its area file. Colors and fonts are in [look-and-feel.md](look-and-feel.md). Signed out, every page shows the sign-in screen instead ([sign-in.md](sign-in.md)).

## Layout

- A Midnight band, 64 pixels tall, runs across the top of every page. It holds the Accountable wordmark on the left, then the five sections: Dashboard, Organizations, Contacts, Deals and Pipeline. Section names are Sea Mist. The current section is white, on a pale pill. On the right sit the search box ([search.md](search.md)), today's date, the Copilot button ([copilot.md](copilot.md)), and the signed-in person's initials, which open the user menu. A top bar leaves the full width for the pipeline's six columns.
- **The initials** sit in a round button, 32 pixels across, Sea Green with Midnight text, 13 px semibold. Its name for screen readers is "Account menu, Maria Lopez", and a tooltip shows the name. How names and initials are worked out is in [sign-in.md](sign-in.md), Decisions.
- **The user menu** opens under the initials, lined up with their right edge, 240 pixels wide. From top to bottom:
  - the person's name, semibold, and their email, small and muted, as text rather than a choice;
  - "Theme", with three choices, each with its icon: Light (a sun), Dark (a moon) and System (a monitor). The current one is ticked, and screen readers hear it as checked;
  - "Sign out", with its icon ([sign-in.md](sign-in.md), Staying signed in).
- Choosing a theme changes the whole page at once, without a reload, and keeps its place, its open dialog and its typing. The menu closes, and focus goes back to the initials.
- Below the band is the page heading, with the page's main action on the right, such as "New deal".
- Pages fill the window from 1280 to 1920 pixels wide, with 32 pixels of padding on each side. At 1280 pixels, with the Copilot panel closed, the six pipeline columns are each about 190 pixels wide, with no sideways scrolling.
- **The Copilot panel,** when open, sits on the right under the band, 400 pixels wide, and the page narrows to sit beside it, so it stays in view and in use. Tables and record pages fit the narrower width: table headings wrap, cells take less room, and a table leaves out the columns it can do without, which its records' pages still show (the deals table's Probability and Expected revenue, and the contacts table's Phone). An email address in a table may wrap after its "@". On the dashboard, below about 1,500 pixels wide, the won and lost chart takes its row's full width, with the open pipeline by stage and the sales funnel side by side under it. The pipeline scrolls sideways while the panel is open ([pipeline.md](pipeline.md), Screen). The panel stays open, with its conversation, while the person moves between pages ([copilot.md](copilot.md), The panel).
- Adding and editing happen in a dialog over the page, so the table or record stays in view behind it.
- A short message confirms each save and delete, such as "Deal saved", and disappears after a few seconds.
- If the server can't be reached, a banner says "Can't reach Accountable's server. Check your internet connection and try again." and offers "Try again".

## Light and dark mode

- The theme is Light, Dark or System. System follows the device's light or dark setting, and changes the moment the device's setting does, without a reload. Someone who has never chosen gets System.
- The choice is kept in the browser's local storage, under `accountable.theme`, as `light`, `dark` or `system`, and not on the server, so it needs no table or migration. It belongs to the browser, not the person: someone else signing in on the same browser gets the same theme. A choice saved by the dark mode button that came before the menu carries over.
- If local storage can't be read, the app follows the device's setting, and the menu still works until the page is reloaded.
- The saved choice, or under System the device's setting, is applied before the page first draws, so reloading in dark mode never flashes light first. The sign-in screen follows it too.

The colors of each mode are in [look-and-feel.md](look-and-feel.md).

## Addresses

| Address | Page |
|---|---|
| `/` | Dashboard |
| `/organizations` and `/organizations/:id` | Organizations table, one organization |
| `/contacts`, `/contacts?status=lead` and `/contacts/:id` | Contacts table, filtered, one contact |
| `/deals` and `/deals/:id` | Deals table, one deal |
| `/pipeline` | Pipeline board |

Signed out, every address shows the sign-in screen, and the page opens once the person signs in. The sign-in screen has no address of its own.

## Several people at once

- Everyone works on the same data. A page shows other people's changes when its data is next loaded: on opening the page, on coming back to the browser tab, and after the person's own save, including changes they confirm in the Copilot. It doesn't change while it sits open.
- When two people change the same record, the last save wins.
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
- The initials are a menu button: Tab reaches it, and Enter, Space or Down opens the menu. The arrow keys move through the menu, Enter or Space chooses, and Escape closes it. Focus goes back to the initials.
- Pressing `/` outside a text field puts focus in the search box ([search.md](search.md), Screen).
- Dialogs keep focus inside them while open. Escape closes them, and focus goes back to the button that opened them.
- Table headings are buttons that sort with Enter, and they announce the sort order (`aria-sort`).
- The pipeline by keyboard is in [pipeline.md](pipeline.md), Keyboard.
- The Copilot button opens and closes the panel with Enter or Space. Escape in the panel closes it, and focus goes back to the button. The panel doesn't trap focus ([copilot.md](copilot.md), Keyboard and accessibility).
- Messages, such as "Deal saved", are announced through a live region.
- Form fields have visible labels, and their errors are linked to them.
