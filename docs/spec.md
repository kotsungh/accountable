# Spec: Accountable

This spec describes Accountable as it stands today. It is the authority on what the product does. This file is the summary of the whole product: the problem it solves, who uses it, what it always does and what's in it. The detail lives in one file per area in `docs/specs/`, listed in the index at the end: each area's data, rules, screens and API, and the layout, look and feel, build, sample data and tests that every area shares.

A change updates this summary and the area files it affects on its own branch, so once the change merges, the spec describes the product as it then is. Each change's intent and plan are in `docs/changes/<branch name>/`.

The look follows the brand skill (`.claude/skills/brand/`), which takes priority over general design guidance. The stack is in `docs/TECH_STACK.md`.

## The problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## The product

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it's a complete sales CRM for one person, running on their own computer: a private Salesforce that does the everyday CRM essentials really well. It feels sharp, modern and professional, and is a pleasure to use.

**Who uses it:** one salesperson at a small company that sells business software and services to other businesses, using Accountable on their own computer every day. The rest of the sales team joins later. No other systems are involved.

**What it always does:**

- It starts with one documented command that works on Mac, Linux and Windows. Setup is installing Node.js and uv once. The first start downloads the app's packages, which needs an internet connection that once. After that it works offline, fonts included ([platform.md](specs/platform.md), Commands).
- The first time it starts, it has realistic sample data, so every screen looks alive ([sample-data.md](specs/sample-data.md)).
- Every change is kept: it's still there after a browser refresh, and every time the app starts it shows every change made before.
- One documented command resets the data to the sample data. It asks first, warning that every change will be lost, and waits for "yes".
- It works in the current version of Google Chrome, and the end-to-end tests run in it. Other browsers come later.
- It opens in light mode, and a toggle on every page switches to dark mode and back. The browser remembers the choice ([layout.md](specs/layout.md), Layout).
- It's designed for a laptop or desktop screen, from a 1280-pixel-wide window to a 1920-pixel-wide one.
- Every action works with the keyboard as well as the mouse, including moving a deal on the pipeline ([layout.md](specs/layout.md), Keyboard and accessibility, and [pipeline.md](specs/pipeline.md), Keyboard).
- It stays quick in real use: with a few thousand of each kind of record, pages open and searches answer in under a second ([platform.md](specs/platform.md), Speed).

## Scope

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

## Index

The areas of the product, each with its decisions, data, rules, screens and API:

| File | What it covers |
|---|---|
| [specs/dashboard.md](specs/dashboard.md) | The dashboard: its figures, charts, follow-ups and recent activity |
| [specs/organizations.md](specs/organizations.md) | Organizations: their table, page, form, deleting and API |
| [specs/contacts.md](specs/contacts.md) | Contacts: statuses, their table and filter, page, form, deleting and API |
| [specs/deals.md](specs/deals.md) | Deals: stages and probability, the move rules, the deal figures, their table, page, form, deleting and API |
| [specs/pipeline.md](specs/pipeline.md) | The pipeline board: columns, cards, dragging, Lost, long columns, the keyboard and its API |
| [specs/activities.md](specs/activities.md) | Activities, timelines and follow-ups: logging, the timeline rules and their API |

What every area shares:

| File | What it covers |
|---|---|
| [specs/layout.md](specs/layout.md) | The top band and dark mode toggle, light and dark mode, the addresses, and how tables, forms, deleting and the keyboard work everywhere |
| [specs/look-and-feel.md](specs/look-and-feel.md) | The chosen design (mockup B), fonts, colors, dark mode colors, charts, the brand's rules and the words |
| [specs/platform.md](specs/platform.md) | How it's built: the database, libraries, folders, the rules for growing, the commands and hooks, the API's conventions and speed |
| [specs/sample-data.md](specs/sample-data.md) | The sample data and the large test data set |
| [specs/testing.md](specs/testing.md) | What the Vitest, pytest and Playwright tests cover, and checking by eye |
