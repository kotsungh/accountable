# Contacts

Part of the spec. [`docs/spec.md`](../spec.md) is the summary of the whole product, with the index of every area file.

The people we deal with, including leads and customers, with a filter by status. Open one to see their organization and a timeline of everything that has happened with them. A lead is a contact with the lead status, so there's no separate list of leads.

## Decisions

- Changing a contact's status by hand writes no timeline entry. Only the automatic change from a won deal does.
- A contact stays a customer if their won deal later moves to another stage. So a move to Won can't be fully undone: the contact's status can be changed back by hand on their page, and the timeline shows what happened. There's no undo button.

## Data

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

Indexes: `contacts(organization_id)` and `contacts(status)`.

Each contact also records who added it and who last changed it ([sign-in.md](sign-in.md), Data).

The columns every table has, and how the database works, are in [platform.md](platform.md), Data.

## Screens

### Contacts table

It works like every table ([layout.md](layout.md), Tables).

| Table | Columns | Search covers |
|---|---|---|
| Contacts | Name, Organization, Job title, Email, Phone, Status | Name, organization, job title, email, phone |

While the Copilot's panel is open, the table leaves out Phone, so it fits beside the panel. The contact's page shows it, and search still covers it ([layout.md](layout.md), Layout).

The contacts table has a status filter above it: All, Leads, Qualified and Customers, each with its count. The filter is kept in the address, so `/contacts?status=lead` opens with Leads chosen.

### Contact page

- The header holds the name, status badge, job title and organization, as a link, with Edit and Delete buttons.
- Under it, who added them and who last changed their record ([sign-in.md](sign-in.md), Who added it).
- A details panel holds the email (a mail link), the phone and the notes.
- The deals where they're the main contact, with stage, value and close date.
- The timeline, with the "Log activity" form at its top ([activities.md](activities.md)).

### Form

The rules every form follows are in [layout.md](layout.md), Forms.

| Form | Fields (* required) |
|---|---|
| Contact | Name*, Email, Phone, Job title, Organization (searchable picker, can be empty), Status (Lead, Qualified or Customer), Notes |

## Deleting

How deleting works everywhere is in [layout.md](layout.md), Deleting.

- **Contact:** "Delete Maria Lopez? This also deletes the 6 activities logged on them. Their 2 deals stay, with no main contact."

The contact message says "them" and "their" because the app doesn't know anyone's pronouns.

## API

The API's conventions are in [platform.md](platform.md), API. Every request needs the person to be signed in, and every contact returned names who added it and who last changed it ([sign-in.md](sign-in.md), API).

| Request | What it does |
|---|---|
| `GET /api/contacts` | Every contact, with their organization's name |
| `POST`, `GET`, `PATCH`, `DELETE /api/contacts[/{id}]` and `GET .../delete-impact` | As for organizations |
| `GET /api/contacts/{id}/timeline` | The contact's timeline, including their deals' entries |
