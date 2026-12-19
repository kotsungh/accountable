# Spec: Accountable

This spec describes Accountable as it stands today: the problem it solves, what it does, its data and rules, its screens, its look and feel, and how it's built. It is the authority on what the product does. A change updates this spec on its own branch, so once the change merges, the spec describes the product as it then is. Each change's intent and plan are in `docs/changes/<branch name>/`.

The look follows the brand skill (`.claude/skills/brand/`), which takes priority over general design guidance. The stack is in `docs/TECH_STACK.md`.

## The problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## The product

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it's a complete sales CRM for one person, running on their own computer: a private Salesforce that does the everyday CRM essentials really well. It feels sharp, modern and professional, and is a pleasure to use.

**Who uses it:** one salesperson at a small company that sells business software and services to other businesses, using Accountable on their own computer every day. The rest of the sales team joins later. No other systems are involved.

**What it always does:**

- It starts with one documented command that works on Mac, Linux and Windows. Setup is installing Node.js and uv once. The first start downloads the app's packages, which needs an internet connection that once. After that it works offline, fonts included (section 7, Commands).
- The first time it starts, it has realistic sample data, so every screen looks alive (section 8).
- Every change is kept: it's still there after a browser refresh, and every time the app starts it shows every change made before.
- One documented command resets the data to the sample data. It asks first, warning that every change will be lost, and waits for "yes".
- It works in the current version of Google Chrome, and the end-to-end tests run in it. Other browsers come later.
- It opens in light mode, and a toggle on every page switches to dark mode and back. The browser remembers the choice (section 4, Layout).
- It's designed for a laptop or desktop screen, from a 1280-pixel-wide window to a 1920-pixel-wide one.
- Every action works with the keyboard as well as the mouse, including moving a deal on the pipeline (section 6).
- It stays quick in real use: with a few thousand of each kind of record, pages open and searches answer in under a second (section 7, Speed).

## 1. Scope

Accountable has five sections:

- **Dashboard**, the landing page: how sales are going at a glance, and the follow-ups that need doing.
- **Organizations**: the companies we do business with. Open one to see its contacts and deals.
- **Contacts**: the people we deal with, including leads and customers, with a filter by status. Open one to see their organization and a timeline of everything that has happened with them.
- **Deals**: the potential sales, with each one's stage, value and close date. Open one to see its details and its timeline.
- **Pipeline**: the deals as cards on a board, one column per stage, moved by dragging or by keyboard.

Every kind of record (organization, contact and deal) can be added, found, sorted, edited and deleted. Activities and follow-ups can be logged on contacts and deals. A lead is a contact with the lead status, so there's no separate list of leads.

**Not in Accountable yet:**

- Sign-in, user accounts, several people sharing the same data, or a record of who did what.
- Making Accountable available beyond the computer it runs on.
- Following the device's own dark mode setting.
- A layout for phones.
- Browsers other than Chrome.
- AI features.
- Email, calendar or phone integrations.
- Currencies other than US dollars.
- Reports beyond the dashboard.
- Tags or custom fields.
- Changing the pipeline stages.
- Importing or exporting data.

## Chosen design: mockup B, Midnight

Three mockups of the dashboard and pipeline were made on the same sample data, in `docs/mockups/`. Mockup B, Midnight, was chosen (`docs/mockups/b-midnight.html`, screenshot `b-midnight.png`). The app matches it, and sections 4 and 5 describe it.

What the app takes from mockup B:

- A Midnight band across the top of every page, holding the wordmark and the five sections.
- On the dashboard, a large Midnight panel holding the four headline figures and the revenue chart. Under it, three panels in a row: deals won and lost, open pipeline by stage, and the sales funnel. Under those, follow-ups and recent activity side by side.
- On the pipeline, a Midnight summary panel with the board's figures and a bar showing the open value by stage. Each column has a colored stage badge, its figures, and its cards on a gray-blue panel. Each open deal's card shows a probability bar.
- The Move menu on each card, as the mockup shows it open on "Store rollout".

The mockup is a guide to the look, not a pixel-exact target. Its data, its fixed date of December 16, 2026, and its captions are mockup only.

The mockup is light mode only. Dark mode keeps the same layout and changes only the colors, as section 5, Dark mode, describes.

## Decisions

The sections below rely on these.

- Tables show 50 rows per page. Search, sort and paging happen in the browser, so they answer instantly.
- Every way of changing a deal's stage follows the same rules: dragging, the keyboard, the card's Move menu, the stage bar on the deal's page and the edit form.
- A deal can be created at any stage. Creating a deal writes no "Moved" entry. A deal created at Won still makes its main contact a customer, and one created at Lost can have a reason.
- Won and Lost deals have a fixed probability, 100% and 0%. Probability can be edited only on open deals.
- A lost reason belongs to the deal only while it's Lost. It's cleared if the deal moves to another stage, and the timeline keeps the reason given at the time.
- Changing a contact's status by hand writes no timeline entry. Only the automatic change from a won deal does.
- A contact stays a customer if their won deal later moves to another stage. So a move to Won can't be fully undone: the contact's status can be changed back by hand on their page, and the timeline shows what happened. There's no undo button.
- An activity belongs to exactly one contact or one deal.
- A contact's timeline follows each deal's current main contact. If a deal's main contact changes, the deal's entries move to the new contact's timeline.
- A deal's main contact can be any contact. The picker lists the contacts at the deal's organization first.
- A new deal goes to the top of its column. So does a deal moved without a chosen place, from the edit form, the Move menu or the stage bar.
- Every deal has a close date. A new open deal's close date starts at 30 days from today. A deal added at Won or Lost, or changed to one of them in the form, starts at today.
- Money is stored as a whole number of US cents, so later work such as invoices can use cents. Deal values are entered and shown in whole US dollars, from $0 to $1,000,000,000.
- "Today" is the computer's own date. A follow-up due today counts as upcoming. "The next 7 days" means today and the 7 days after it.
- The funnel counts each deal at the furthest stage it has reached. A deal lost at Proposal still counts at New, Qualified and Proposal.
- Sample data dates are set relative to the day the data is created. The same data is created every time.
- The sample companies and people are invented. Their websites and emails use the reserved `.example` domain, so no real business is named.
- Fonts come with the app, from the `@fontsource` npm packages, instead of from Google's servers, so the app works offline.
- Light mode is the default. The choice of mode is kept in the browser's local storage, under `accountable.theme`, and not on the server, so it needs no table or migration. Once sign-in arrives it can move to a per-user setting. If local storage can't be read, the app opens in light mode and the toggle still works until the page is reloaded.
- The saved mode is applied before the page first draws, so reloading in dark mode never flashes light first.
- `npm run seed -- --yes` skips the question, for tests and scripts. Without a terminal to ask in and without `--yes`, `npm run seed` stops and changes nothing.

## 2. Data

The backend keeps the data through SQLAlchemy Core, with no raw SQL. For now the database is one SQLite file. Later it's Supabase's Postgres, so the code uses nothing that only SQLite understands (see "Built to grow" in section 7).

The database enforces the foreign keys, so deletes cascade in the database itself. On SQLite that takes `PRAGMA foreign_keys = ON` on every connection.

The tables are made by numbered Alembic migrations, starting with `0001`. The backend runs any that are missing when it starts, and loads the sample data when the database is new.

Every table has `id` (integer primary key), `created_at` and `updated_at`, which the server sets.

### organizations

| Column | Type | Rules |
|---|---|---|
| name | text | Required, up to 200 characters |
| website | text | Optional. Shown as a link, with `https://` added if missing |
| industry | text | Optional, free text. The form suggests industries already in use |
| notes | text | Optional |

### contacts

| Column | Type | Rules |
|---|---|---|
| name | text | Required, up to 200 characters |
| email | text | Optional. Must look like an email address |
| phone | text | Optional, free text |
| job_title | text | Optional |
| notes | text | Optional |
| organization_id | integer | Optional, links to organizations. Set to empty when the organization is deleted |
| status | text | `lead`, `qualified` or `customer`. Starts as `lead` |

### deals

| Column | Type | Rules |
|---|---|---|
| name | text | Required, up to 200 characters |
| organization_id | integer | Required, links to organizations. Deleted with the organization |
| contact_id | integer | Optional main contact, links to contacts. Set to empty when the contact is deleted |
| stage | text | `new`, `qualified`, `proposal`, `negotiation`, `won` or `lost` |
| value_cents | integer | The value in US cents, 0 or more. Entered and shown in whole dollars, so for a deal it's always a multiple of 100 |
| probability | integer | 0 to 100 |
| close_date | date | Required. Expected for open deals, actual for won and lost ones |
| lost_reason | text | Optional, only while the stage is `lost` |
| notes | text | Optional |
| position | integer | The deal's place in its stage's column, 0 at the top |
| furthest_stage | text | The furthest of New, Qualified, Proposal, Negotiation and Won that the deal has reached. Used by the funnel |

### activities

| Column | Type | Rules |
|---|---|---|
| kind | text | Logged: `note`, `call`, `email`, `meeting`. Written by Accountable: `stage_change`, `status_change` |
| contact_id | integer | Links to contacts. Deleted with the contact |
| deal_id | integer | Links to deals. Deleted with the deal |
| description | text | Required for logged activities. For entries Accountable writes, the generated text, such as "Moved from Proposal to Negotiation" |
| occurred_at | datetime | When it happened. Starts as now |
| follow_up_date | date | Optional, logged activities only |
| follow_up_done | boolean | Starts as false |
| from_value, to_value | text | For entries Accountable writes: the old and new stage or status |

Exactly one of `contact_id` and `deal_id` is set, enforced by a check constraint.

Indexes: `contacts(organization_id)`, `contacts(status)`, `deals(organization_id)`, `deals(contact_id)`, `deals(stage, position)`, `activities(contact_id, occurred_at)`, `activities(deal_id, occurred_at)` and `activities(follow_up_date)`.

## 3. Rules

### Stages and probability

| Stage | Usual probability | Open? |
|---|---|---|
| New | 10% | Yes |
| Qualified | 25% | Yes |
| Proposal | 50% | Yes |
| Negotiation | 75% | Yes |
| Won | 100% | No |
| Lost | 0% | No |

### Moving a deal to another stage

The server does all of this in one transaction, whichever way the move was made:

1. The stage changes and the probability becomes the new stage's usual one. The edit form is the one exception: it fills in the new stage's usual probability as the stage is chosen, and a probability changed in the form before saving is kept if the deal stays open.
2. The deal goes to the chosen place in the new column, or to the top if none was chosen. The positions of the other cards in both columns close up or make room.
3. `furthest_stage` moves forward if the new stage is further along. Lost never counts as further.
4. When the deal moves to Won or Lost, its close date becomes today.
5. When the deal moves to Won and it has a main contact who isn't a customer, the contact becomes a customer. A `status_change` entry, "Status changed from Lead to Customer", is written on the contact.
6. When the deal moves to Lost, the reason given, which can be blank, is saved on the deal. When it leaves Lost, the reason is cleared.
7. A `stage_change` entry is written on the deal: "Moved from Proposal to Negotiation", or "Moved from Negotiation to Lost. Reason: chose a cheaper supplier" when a reason was given.

Moving a card within its own column changes only positions, with no timeline entry.

### Figures

- **Open deal:** a deal at New, Qualified, Proposal or Negotiation.
- **Expected revenue:** the sum of value times probability for open deals.
- **Late deal:** an open deal whose close date is before today.
- **Revenue won in a month:** the total value of won deals whose close date falls in that month.
- **Win rate:** deals won divided by deals won or lost, counting deals with a close date in the last 12 months.
- **Overdue follow-up:** not done, and its date is before today.
- **Upcoming follow-up:** not done, and due today or in the 7 days after.

### Timelines

- A deal's timeline shows its own entries.
- A contact's timeline shows their own entries, plus the entries on every deal where they're the main contact. Each deal entry names its deal and links to it.
- Entries are newest first, by `occurred_at`, then by newest `id`.
- Logged activities can be edited and deleted. The server refuses to edit or delete `stage_change` and `status_change` entries, and the screens offer no way to.

### Deleting

Before anything is deleted, the server reports what will happen to the linked records, and the confirm dialog shows it:

- **Organization:** "Delete Harbour Logistics? This also deletes its 3 deals and their 14 activities. Its 5 contacts stay, with no organization."
- **Contact:** "Delete Maria Lopez? This also deletes the 6 activities logged on them. Their 2 deals stay, with no main contact."
- **Deal:** "Delete Harbour Logistics support renewal? This also deletes its 8 activities, including its changes of stage."

Parts with a count of zero are left out. The contact message says "them" and "their" because the app doesn't know anyone's pronouns.

## 4. Screens

### Layout

- A Midnight band, 64 pixels tall, runs across the top of every page. It holds the Accountable wordmark on the left, then the five sections: Dashboard, Organizations, Contacts, Deals and Pipeline. Section names are Sea Mist. The current section is white, on a pale pill. Today's date sits on the right, followed by the dark mode toggle. A top bar leaves the full width for the pipeline's six columns.
- The dark mode toggle is an icon button in Sea Mist, white on hover: a moon in light mode and a sun in dark mode. Its name for screen readers is always "Dark mode", and it reports whether dark mode is on with `aria-pressed`. A tooltip says "Switch to dark mode" or "Switch to light mode". The whole page changes at once, without a reload, and keeps its place, its open dialog and its typing.
- Below it is the page heading, with the page's main action on the right, such as "New deal".
- Pages fill the window from 1280 to 1920 pixels wide, with 32 pixels of padding on each side. At 1280 pixels, the six pipeline columns are each about 190 pixels wide, with no sideways scrolling.
- Adding and editing happen in a dialog over the page, so the table or record stays in view behind it.
- A short message confirms each save and delete, such as "Deal saved", and disappears after a few seconds.
- If the server can't be reached, a banner says "Can't reach Accountable's server. Check that it's still running." and offers "Try again".

### Addresses

| Address | Page |
|---|---|
| `/` | Dashboard |
| `/organizations` and `/organizations/:id` | Organizations table, one organization |
| `/contacts`, `/contacts?status=lead` and `/contacts/:id` | Contacts table, filtered, one contact |
| `/deals` and `/deals/:id` | Deals table, one deal |
| `/pipeline` | Pipeline board |

### Dashboard

The dashboard shows how sales are going at a glance, and what needs doing next. From top to bottom:

1. **Four headline figures:**
   - Open pipeline: its total value and number of deals.
   - Expected revenue: weighted by probability.
   - Won this month: revenue and number of deals.
   - Win rate: over the last 12 months.
2. **Revenue won**, a line chart covering the last 12 months, including this one. Hovering or focusing a month shows its revenue and number of deals won.
3. **Deals won and lost**, a bar chart by month over the same 12 months, with won and lost bars side by side.
4. **Open pipeline by stage**, the pipeline visual: one bar split into the four open stages, each part's length showing its share of the open value, with 2 pixels between parts. Under the bar, a small table lists each stage with its color dot, number of deals, value and expected revenue, then the totals. Clicking a stage opens the pipeline.
5. **Sales funnel**, for deals created in the last 12 months: New, Qualified, Proposal, Negotiation and Won. Each stage has a bar from the left, its length showing the value that reached it, labeled with the value in short form, such as "$1.52M", and its share of New. The stage name and number of deals sit to the left.
6. **Follow-ups**: overdue ones first, then those due in the next 7 days, each in date order. Each row has a round "Mark done" checkbox, the type's icon, the description, and the contact or deal it's on, as a link, followed by its organization's name, or "no organization". On the right is a calendar icon and when it's due, such as "3 days overdue" in Raspberry text or "Due tomorrow" in Cerulean text. A done row leaves the list. When there are none, it says "No follow-ups due this week."
7. **Recent activity**: the 10 latest entries, logged or written by Accountable, that have already happened. They're shown as a timeline, with each entry's icon joined to the next by a line. Each entry shows the text, the record and the time, such as "2 hours ago". An entry Accountable wrote has its icon in the color of the stage the deal moved to, and its text in muted ink.

The arrangement, as in mockup B:

- **The Midnight panel**, full width, with rounded corners. It holds the four headline figures in a row, and under them the revenue chart, also full width. The figures are white, their labels Sea Mist and their notes `#9FB6BD`. It stays Midnight in dark mode.
- **A row of three panels:** deals won and lost, open pipeline by stage, and the sales funnel. Panels are white in light mode and black in dark mode.
- **A row of two panels:** follow-ups and recent activity.

At 1920 pixels the arrangement stays the same, and the panels and charts grow wider.

Charts use Recharts with its keyboard layer turned on, so a month can be reached with the arrow keys. Each chart has a short text summary for screen readers, such as "Revenue won, last 12 months: highest in October, $182,000".

### Tables: Organizations, Contacts and Deals

All three tables work the same way, with TanStack Table:

- A search box filters as you type. It ignores case and matches any part of the searched columns.
- Clicking a column heading sorts by it, and clicking again reverses the order. An arrow shows which column is sorted, and in which direction. The tables start sorted by name, A to Z.
- 50 rows per page, with Previous and Next and "Showing 1–50 of 312".
- Clicking a row's name opens its page. Each row has Edit and Delete buttons.
- A "New organization", "New contact" or "New deal" button opens the form.
- When the search finds nothing, the table says so: "No contacts match "acme"."

| Table | Columns | Search covers |
|---|---|---|
| Organizations | Name, Industry, Website, Contacts, Open deals, Open value | Name, industry, website |
| Contacts | Name, Organization, Job title, Email, Phone, Status | Name, organization, job title, email, phone |
| Deals | Name, Organization, Main contact, Stage, Value, Probability, Expected revenue, Close date | Name, organization, main contact, stage |

The contacts table has a status filter above it: All, Leads, Qualified and Customers, each with its count. The filter is kept in the address, so `/contacts?status=lead` opens with Leads chosen. On the deals table, a late deal's close date shows a "Late" badge.

### Organization page

- The header holds the name, industry and website, with Edit and Delete buttons.
- Notes.
- Its contacts in a table, with an "Add contact" button that starts the form with this organization filled in.
- An "Open pipeline" panel with its open value, expected revenue, number of open deals and number of contacts.
- Its deals in a table, with an "Add deal" button that starts the form with this organization filled in.

### Contact page

- The header holds the name, status badge, job title and organization, as a link, with Edit and Delete buttons.
- A details panel holds the email (a mail link), the phone and the notes.
- The deals where they're the main contact, with stage, value and close date.
- The timeline, with the "Log activity" form at its top.

### Deal page

- The header holds the name, stage badge, a "Late" badge when it's late, and the organization and main contact as links, with Edit and Delete buttons.
- A stage bar shows the six stages in order, with the current one marked. Choosing another stage moves the deal, by click or by keyboard. Choosing Lost asks for the reason.
- A details panel holds the value, probability, expected revenue, close date, the lost reason when it's Lost, and notes.
- The timeline, with the "Log activity" form at its top.

### Log activity form and timeline

- **The form:** type (Note, Call, Email or Meeting), description, when it happened (starts as now), and an optional follow-up date. Then "Save".
- **Timeline entries:** each shows an icon for its type, the description, the date and time, and on a contact's timeline the deal it's on. If an entry has a follow-up, it shows the date with a badge: "Overdue" (Raspberry), "Upcoming" (Cerulean, for any date from today on) or "Done".
- **Logged entries** also have "Mark done" (when there's a follow-up), Edit and Delete.
- **Entries Accountable wrote** have a distinct icon, a lighter style and no actions.

### Pipeline

- Under the page heading, with its "New deal" button that adds a deal at New, is a Midnight summary panel. It holds four figures: the open pipeline's total value, its expected revenue, the number of open deals, and the number running late, marked with a Raspberry dot. Beside them, a bar splits the open value by stage, with each stage's name and short value under it.
- **Columns:** one per stage, in order. Each column heading shows:
  - the stage name in a badge in the stage's tint, with Won in Midnight with white text;
  - the number of deals;
  - a "+" button that opens the form with that stage chosen, labeled "Add deal at Negotiation" and so on for screen readers;
  - the total value;
  - the expected revenue, or "Last 90 days" for Won and Lost.
- **Won and Lost columns:** with a few thousand deals, most are won or lost, and showing them all would be slow and hard to use. So the Won and Lost columns show deals closed in the last 90 days, say so in their headings, and link to the deals table for the rest. Their totals cover the same 90 days. The four open columns show every open deal.
- **Column panels:** each column's cards sit on a rounded gray-blue panel, `#E3EAEC` in light mode and `#0A3140` in dark mode.
- **Cards:** white in light mode and black in dark mode, each showing the deal name (up to two lines), the organization, the main contact, the value and the close date.
  - A late deal's card has a Raspberry "Late" badge, and its close date is in Raspberry text.
  - An open deal's card ends with a thin bar in the stage's color, showing its probability of close.
  - A lost deal's card shows its reason.
  - Clicking a card opens the deal.
- **Dragging:** a card can be dragged to any place in any column, with dnd-kit. A drag starts after the pointer moves 5 pixels, so a click still opens the deal. A space opens where the card will land.
- **Updates:** the totals change the moment a card is dropped, and the server is told at the same time. If the server refuses the move, the card goes back and a message says why. Moves made before an earlier one is saved are each saved, and once none is waiting the board shows the server's version.
- **A drop on Lost** is the one exception to telling the server at once: the server is told when the reason dialog closes, so the reason is part of the single "Moved to Lost" entry, which can't be edited later. Escape counts as Skip, which sends the move.
- **Lost:** dropping a card on Lost leaves it there and opens a dialog: "Why was this deal lost?" It has a text box and two buttons, "Save reason" and "Skip". Escape means Skip. Either way the deal is Lost.
- **Empty columns:** a column with no cards says "No deals" and still takes drops.
- **Long columns:** a column shows its first 25 cards, so a board with hundreds of deals still opens quickly. Under them, a button such as "Show 25 more of 60" shows the next 25 and moves focus to the first of them. A card moved by dragging or by its Move menu to a place further down stays in sight. The column's count and figures always cover all its deals, and the keyboard's arrow keys move a card among the cards shown.

### Forms

| Form | Fields (* required) |
|---|---|
| Organization | Name*, Website, Industry (with suggestions), Notes |
| Contact | Name*, Email, Phone, Job title, Organization (searchable picker, can be empty), Status (Lead, Qualified or Customer), Notes |
| Deal | Name*, Organization* (searchable picker), Main contact (searchable picker, can be empty), Stage, Value in US dollars*, Probability % (fills in from the stage, open stages only), Close date* (a date field), Lost reason (shown only at Lost), Notes |

- Errors show under each field in plain words, such as "Enter a name" and "Choose an organization".
- The server checks every field too and returns the same messages, and the form shows them.
- "Save" stays available. Pressing Enter in a single-line field saves.

## 5. Look and feel

### Fonts

- **Instrument Sans** for headings and body. Page headings 28 px semibold, panel headings 16 px semibold, body 14 px, small labels 12 px medium.
- **JetBrains Mono** for money, percentages, counts, dates in tables and cards, and the headline figures, at 32 px. Figures line up because the font is monospaced.
- **Instrument Serif** only as an accent, such as the line under the wordmark or a short message on an empty page. Never for figures or labels.
- All three come with the app, from the `@fontsource` npm packages.

### Colors

In the code, colors are named by their role, not by their color: `--surface` for the page, `--panel`, `--ink`, `--ink-muted`, `--inverse` for Midnight surfaces such as the top band, `--accent` for the main button, and so on. The brand's colors are defined once, in `frontend/src/styles/palette.css`, and the roles in `frontend/src/styles/tokens.css`: first for light mode, then for dark mode, under `data-theme="dark"` on the page's root element. Screens, components and charts use only the roles, so they follow the mode with no colors of their own.

The tables below are light mode. Dark mode is after them.

| Use | Color |
|---|---|
| Page background | `#F0F4F5` |
| Panels and cards | White, rounded (12 px panels, 10 px cards, 8 px buttons and fields), no outline. A soft shadow at most |
| Text | Midnight `#073B4C` |
| Muted text | `#4A6B75` (5.2 to 1 on the page background) |
| Main button | Sea Green `#06D6A0`, Midnight text |
| Other buttons | White, Midnight text |
| Delete button | `#CD123F`, white text |
| Keyboard focus ring | Cerulean `#118AB2`, 2 px, offset 2 px |
| Late, overdue | Raspberry |
| Upcoming | Cerulean |

Colors for stages and statuses. There are six stages and five brand colors, so the four open stages take the brand's order: New Sea Green, Qualified Marigold, Proposal Coral and Negotiation Cerulean. Won is Midnight, the brand's ink, and Lost is Raspberry. The same colors are used on the board, in the funnel and in the charts.

White text on Cerulean has a contrast of 3.96 to 1, and on Raspberry 3.62 to 1, but small text needs 4.5 to 1 (WCAG AA). So the solid colors are used for chart marks, color dots and large figures, and small text, such as badges, uses a pale tint of the color with a darker shade of it for the text. The Delete button uses a darker Raspberry, `#CD123F`, with white text.

| Meaning | Solid color (dots, chart marks, large figures) | Badge: tint and text |
|---|---|---|
| New | Sea Green `#06D6A0` | `#D7F8F0`, text `#037D5D` |
| Qualified | Marigold `#FFC145` | `#FFF5E1`, text `#946200` |
| Proposal | Coral `#F78C6B` | `#FEEDE7`, text `#C8380B` |
| Negotiation | Cerulean `#118AB2` | `#D9ECF3`, text `#0E7191` |
| Won | Midnight `#073B4C` | Midnight, white text |
| Lost | Raspberry `#EF476F` | `#FCE2E8`, text `#CD123F` |
| Lead | Coral | As Proposal |
| Qualified (contact) | Marigold | As Qualified |
| Customer | Sea Green | As New |

Every text color in these tables passes 4.5 to 1 on white, on the page background and on its tint.

On Midnight (the top band, the dashboard's panel and the pipeline's summary):

| Use | Color |
|---|---|
| Figures and headings | White (12.1 to 1) |
| Labels | Sea Mist `#CDD8DB` (8.3 to 1) |
| Notes and chart axis labels | `#9FB6BD` (5.7 to 1) |
| Chart grid lines | `#1D4C5C` |
| The revenue line | Sea Mist. Won's color is the brand's ink, and Sea Mist is the ink on dark backgrounds |

These Midnight surfaces look the same in both modes.

### Dark mode

Dark mode follows the brand's dark surfaces: a `#04232E` page with black panels and cards. The layout, shapes, fonts and words are the same as in light mode. Sea Mist is the ink, and the bright colors are lightened for small text instead of darkened.

| Use | Color |
|---|---|
| Page background | `#04232E` |
| Panels, cards, dialogs and messages | Black `#000000`, with the same rounding and no outline |
| Menus, pickers and chart tooltips | Midnight `#073B4C`, so they stand out from the black panels and cards they open over. White in light mode, like panels |
| Pipeline column panels | `#0A3140` |
| Field borders and table lines | `#2A5666` |
| Text | Sea Mist `#CDD8DB` (14.4 to 1 on black, 11.2 on the page) |
| Muted text | `#9FB6BD` (9.9 to 1 on black, 7.7 on the page, 6.5 on column panels) |
| Links | Light Cerulean `#5CB8D9` (9.3 to 1 on black) |
| Main button | Sea Green `#06D6A0`, Midnight text, as in light mode |
| Other buttons | Midnight `#073B4C`, Sea Mist text (8.3 to 1) |
| Delete button | `#CD123F`, white text (5.6 to 1), as in light mode |
| Keyboard focus ring | Light Cerulean `#5CB8D9`, 2 px, offset 2 px (at least 5.3 to 1 on every dark surface, Midnight included) |
| Late, overdue | Light Raspberry `#F7849F` for text, Raspberry for dots |
| Upcoming | Light Cerulean `#5CB8D9` |
| Behind an open dialog | Black at 60% |
| Midnight surfaces | Midnight `#073B4C`, with the same text colors as in light mode. A little lighter than the page, so they still stand out |

Stages and statuses in dark mode. Badges use a dark tint of the color with a light shade of it for the text. Won, the brand's ink, becomes Sea Mist, as the revenue line already is.

| Meaning | Solid color (dots, chart marks, large figures) | Badge: tint and text |
|---|---|---|
| New | Sea Green `#06D6A0` | `#04342A`, text `#5BE4BF` |
| Qualified | Marigold `#FFC145` | `#3A2C08`, text `#FFD47A` |
| Proposal | Coral `#F78C6B` | `#3D1F14`, text `#F9A98F` |
| Negotiation | Cerulean `#118AB2` | `#082F3D`, text `#5CB8D9` |
| Won | Sea Mist `#CDD8DB` | Sea Mist, Midnight text |
| Lost | Raspberry `#EF476F` | `#3F0F1C`, text `#F7849F` |
| Lead, Qualified (contact), Customer | As in light mode: Coral, Marigold and Sea Green | As Proposal, Qualified and New |

Every text color in these two tables passes 4.5 to 1 on black, on the page, on the column panels, on Midnight and on its own tint. The lowest is light Raspberry on Midnight, at 5.0 to 1.

Everything else follows the mode too: the charts, the dialogs, the Move menu and the pickers, the messages, the server banner, the stage bar and the timeline. The fonts are unchanged.

### Charts

- The brand's colors fail some standard chart checks. Marigold and Coral are close to each other, and Sea Green, Marigold and Coral are faint on white. So every chart names its stages or series in text: direct labels, a legend, or a table beside it. Color is never the only way to tell them apart.
- Parts of a split bar, and bars side by side, have 2 pixels of space between them.
- Bars have rounded ends of 4 pixels at the value end only.
- Charts take their colors from the roles, so they change with the mode at once. On dark panels, axis labels are `#9FB6BD` and grid lines `#1D4C5C`, as on Midnight, and Won's bars and marks are Sea Mist.

### Rules from the brand

- Panels have no outline, no border along one edge, and no line across the top of the page.
- Gradients are used rarely, if at all.
- Sea Green and Marigold are never used for small text. Use their darker shades from the table above.

### Words

- Plain business English, in sentence case. Short labels: "New deal", "Log activity", "Mark done", "Save", "Cancel".
- No jargon and no exclamation marks.
- Money always shows its currency: `$48,000`. Headline figures can be shortened, `$1.2M`, with the full amount on hover and for screen readers.
- Dates read "Jan 12, 2027". Times read "2:30 PM". Recent times read "2 hours ago" or "Yesterday".

## 6. Keyboard and accessibility

- Every action can be reached with Tab and done with Enter or Space. The focus ring is always visible, in both modes.
- The dark mode toggle is a button like any other: Tab reaches it, Enter or Space switches the mode, and focus stays on it.
- Dialogs keep focus inside them while open. Escape closes them, and focus goes back to the button that opened them.
- Table headings are buttons that sort with Enter, and they announce the sort order (`aria-sort`).
- **Pipeline, by keyboard:**
  - Tab reaches each card.
  - Space picks a card up, the arrow keys move it between columns and up and down within one, Space drops it, and Escape puts it back. This uses dnd-kit's keyboard support.
  - Each card also has a "Move" menu button, with "Move to New", "Move to Qualified" and the other stages, plus "Move up" and "Move down".
  - Each move is announced to screen readers, such as "Moved Harbour support renewal to Negotiation, position 2 of 5". So is picking a card up, and putting it back with Escape.
- Messages, such as "Deal saved", are announced through a live region.
- Form fields have visible labels, and their errors are linked to them.

## 7. How it's built

### Libraries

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

### Folders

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

### Built to grow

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
- **Colors** are named by role (section 5). Each mode sets every role, so a new screen gets both modes for free.
- **Sections:** the top bar, the routes and the layout test all read one list of sections, so a new section is one entry.
- **Ports:** the dev and test ports come from settings, with the defaults below, so two copies of the repo can run their tests at once.

Left for later changes, because the structure above makes them additions:

- a user or owner on each record
- changeable stages
- search on the server
- other currencies

### Commands

- **`npm run dev`:**
  - Needs Node.js and uv, installed once, as `docs/TECH_STACK.md` says.
  - Installs the npm packages and runs `uv sync` if they're missing, using only Node's built-in modules for this step. That needs an internet connection the first time only.
  - Starts the backend at `http://127.0.0.1:8000` and the frontend at `http://localhost:5173`, or the ports in `ACCOUNTABLE_API_PORT` and `ACCOUNTABLE_WEB_PORT`. The frontend passes `/api` requests to the backend. The backend brings the database up to date with the migrations as it starts.
  - Opens the browser at the dashboard.
  - Ctrl+C stops both.
- **`npm run seed`:**
  - Brings the database up to date with the migrations.
  - Warns "This replaces all your data with the sample data. Every change you've made will be lost. Type yes to continue:" and resets the data only after "yes". With `--yes`, it doesn't ask.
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

### API

JSON under `/api`. Bad input gets a 422 with a message for each field. A missing record gets a 404. Changing an entry Accountable wrote gets a 409.

| Request | What it does |
|---|---|
| `GET /api/organizations` | Every organization, with its contact count, open deal count and open value |
| `POST /api/organizations` | Adds one |
| `GET /api/organizations/{id}` | One organization, with its contacts and deals |
| `PATCH`, `DELETE /api/organizations/{id}` | Edits or deletes one |
| `GET /api/organizations/{id}/delete-impact` | The counts for the confirm dialog |
| `GET /api/organizations/industries` | The industries already used, for the form's suggestions |
| `GET /api/contacts` | Every contact, with their organization's name |
| `POST`, `GET`, `PATCH`, `DELETE /api/contacts[/{id}]` and `GET .../delete-impact` | As for organizations |
| `GET /api/contacts/{id}/timeline` | The contact's timeline, including their deals' entries |
| `GET /api/deals` | Every deal, with its organization's and main contact's names, expected revenue and late flag |
| `POST`, `GET`, `PATCH`, `DELETE /api/deals[/{id}]` and `GET .../delete-impact` | As for organizations. A `PATCH` that changes the stage follows the move rules |
| `POST /api/deals/{id}/move` | Body: `stage`, `index` (its place in the column, optional) and `lost_reason` (optional). Follows the move rules |
| `GET /api/deals/{id}/timeline` | The deal's timeline |
| `GET /api/pipeline` | The board: open deals and the last 90 days of won and lost deals, in order, with the totals |
| `POST /api/activities` | Logs an activity on one contact or deal. Activities carry the name of their record's organization: the deal's, or else the contact's |
| `PATCH`, `DELETE /api/activities/{id}` | Edits it, including marking its follow-up done, or deletes it. Logged activities only |
| `GET /api/dashboard` | Every dashboard figure, worked out in SQL |

### Speed

- The list requests return all the rows a table needs in one response. The browser searches, sorts and pages them, so typing in the search box doesn't wait on the server.
- The dashboard and pipeline figures are worked out by the database, using the indexes above.
- The pipeline draws at most 25 cards a column until more are asked for (section 4, Long columns). Drawing every card, over 500 with the large data set, made it the one page slower than a second on a slower computer.
- The target, with 3,000 of each kind of record: every request answers in under 300 milliseconds, and every page is drawn in under a second.

## 8. Sample data

The sample data is a small company selling business software and services: software licences, onboarding projects and support contracts, with deals worth $5,000 to $150,000. It's created with a fixed random seed, so it's the same every time, and its dates are set relative to the day it's created.

- **15 organizations** across Manufacturing, Healthcare, Logistics, Retail, Financial services, Education, Hospitality and Construction, with websites and notes.
- **45 contacts:** about 18 leads, 12 qualified and 15 customers, with realistic job titles. 3 of them have no organization.
- **35 deals:**
  - 5 at New, 5 at Qualified, 5 at Proposal and 4 at Negotiation.
  - 10 won, spread over the past 12 months, so the line chart has a shape.
  - 6 lost, 4 of them with a reason, such as "Chose a cheaper supplier" or "Budget moved to next year".
  - 3 open deals running late, and 3 deals with no main contact.
  - The open deals' close dates spread over the next 4 months.
  - Every won deal's main contact is a customer.
- **About 100 logged activities** of all four types, plus the stage changes that each deal's history implies.
  - Follow-ups: 6 due in the next 7 days, 4 overdue, 5 later than that and 8 already done.
  - Every contact and deal page shows at least one entry, and most show several.
- Names are invented. Websites and emails use the `.example` domain, such as `harbourlogistics.example`.

The tests also use a large data set, 3,000 of each kind of record, to check the speed target. Moving 3,000 deals one at a time would take minutes, so it's written in bulk, and a test checks that it ends up as the move rules would leave it: positions numbered from 0 in each column, closed deals at their fixed probability, won deals' contacts as customers, and a "Moved" entry for every closed deal.

## 9. Testing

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
