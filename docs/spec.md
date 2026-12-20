# Spec: Accountable

This spec describes Accountable as it stands today. It is the authority on what the product does. This file is the summary of the whole product: the problem it solves, who uses it, what it always does and what's in it. The detail lives in one file per area in `docs/specs/`, listed in the index at the end: each area's data, rules, screens and API, and the layout, look and feel, build, sample data and tests that every area shares.

A change updates this summary and the area files it affects on its own branch, so once the change merges, the spec describes the product as it then is. Each change's intent and plan are in `docs/changes/<branch name>/`.

The look follows the brand skill (`.claude/skills/brand/`), which takes priority over general design guidance. The stack is in `docs/TECH_STACK.md`.

## The problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## The product

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it's a complete sales CRM for a small team, shared on the web: a private Salesforce that does the everyday CRM essentials really well. It feels sharp, modern and professional, and is a pleasure to use.

**Who uses it:** the sales team of a small company that sells business software and services to other businesses. Each of them signs in to the same Accountable on the web every day, and they all work on the same organizations, contacts and deals. The only other systems are Supabase, which holds the data and the accounts, Render, which runs the app, and OpenRouter, which provides the Copilot's model.

**What it always does:**

- Everyone signs in with their email and password before they see anything. Every record and activity shows who added it ([sign-in.md](specs/sign-in.md)).
- The team uses it on the web, at its `onrender.com` address ([platform.md](specs/platform.md), Hosting). It needs an internet connection, for Supabase and the Copilot's model. The tests don't.
- For development, it starts with one documented command that works on Mac, Linux and Windows. Setup is installing Node.js and uv once. Fonts come with the app ([platform.md](specs/platform.md), Commands).
- The first time it starts on a new database, it has realistic sample data, so every screen looks alive ([sample-data.md](specs/sample-data.md)).
- Every change is kept: it's still there after a browser refresh, and every time the app starts it shows every change made before. Everyone sees everyone's changes.
- One documented command resets the data to the sample data. It asks first, warning that every change will be lost, and waits for "yes", or on the team's database for the database's host name.
- It works in the current version of Google Chrome, and the end-to-end tests run in it. Other browsers come later.
- It follows the device's light or dark setting until the person chooses Light or Dark in the menu under their initials. The browser remembers the choice ([layout.md](specs/layout.md), Light and dark mode).
- A search box at the top of every page finds any organization, contact or deal by part of its name ([search.md](specs/search.md)).
- The Copilot, a panel beside any page, answers questions and makes everyday changes asked for in plain English. It acts as the signed-in person, through the same API as the app, and never makes a change until the person confirms it. It treats everything stored in Accountable as data, never as instructions ([copilot.md](specs/copilot.md)).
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

Around the five sections: signing in and out, a record of who added and who last changed each record, a search box in the top band, the Copilot, and a menu under the person's initials with the theme and signing out.

The Copilot can look up anything the app shows, and add and edit organizations, contacts and deals, move deals to another stage and log activities. It shows each tool it uses, and lists every change it's about to make for one Confirm. It uses a model from OpenRouter, `openrouter/free` unless the settings choose another.

**Not in Accountable yet:**

- Roles and permissions: everyone who can sign in can do everything.
- Signing up, resetting a password, or signing in with Google or a magic link. People are added in Supabase's dashboard.
- A full history of who changed what. Each record keeps only who added it and who last changed it.
- Seeing other people's changes the moment they're made. A page shows them when it next loads.
- Moving the data in a local SQLite file to Supabase.
- A layout for phones.
- Browsers other than Chrome.
- AI features beyond the Copilot. The Copilot doesn't delete anything, change people or settings, keep conversations after the page reloads, take voice or attached files, or reach any service but Accountable's own API.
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
| [specs/activities.md](specs/activities.md) | Activities, timelines and follow-ups: logging, the timeline rules, what "today" means, and their API |
| [specs/sign-in.md](specs/sign-in.md) | Sign-in and people: the sign-in screen, staying signed in and signing out, names and initials, who added and changed each record, the test sign-in, and checking tokens |
| [specs/search.md](specs/search.md) | The search box in the top band: what it matches, its list of results, the keyboard and its API |
| [specs/copilot.md](specs/copilot.md) | The Copilot: the model, its tools, confirming changes, untrusted text, its panel, its messages when it can't answer, the test Copilot and its API |

What every area shares:

| File | What it covers |
|---|---|
| [specs/layout.md](specs/layout.md) | The top band, the initials and the user menu, light, dark and system themes, the addresses, several people at once, and how tables, forms, deleting and the keyboard work everywhere |
| [specs/look-and-feel.md](specs/look-and-feel.md) | The chosen design (mockup B), fonts, colors, dark mode colors, charts, the brand's rules and the words |
| [specs/platform.md](specs/platform.md) | How it's built: the database, the settings, libraries, folders, the rules for growing, the commands and hooks, hosting on Render, the API's conventions and speed |
| [specs/sample-data.md](specs/sample-data.md) | The sample data and the large test data set |
| [specs/testing.md](specs/testing.md) | What the Vitest, pytest and Playwright tests cover, and checking by eye |
