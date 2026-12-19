# Organizations

Part of the spec. [`docs/spec.md`](../spec.md) is the summary of the whole product, with the index of every area file.

The companies we do business with. Open one to see its contacts and deals.

## Data

### organizations

| Column | Type | Rules |
|---|---|---|
| name | text | Required, up to 200 characters |
| website | text | Optional. Shown as a link, with `https://` added if missing |
| industry | text | Optional, free text. The form suggests industries already in use |
| notes | text | Optional |

Each organization also records who added it and who last changed it ([sign-in.md](sign-in.md), Data).

The columns every table has, and how the database works, are in [platform.md](platform.md), Data.

## Screens

### Organizations table

It works like every table ([layout.md](layout.md), Tables).

| Table | Columns | Search covers |
|---|---|---|
| Organizations | Name, Industry, Website, Contacts, Open deals, Open value | Name, industry, website |

### Organization page

- The header holds the name, industry and website, with Edit and Delete buttons.
- Under it, who added it and who last changed it ([sign-in.md](sign-in.md), Who added it).
- Notes.
- Its contacts in a table, with an "Add contact" button that starts the form with this organization filled in.
- An "Open pipeline" panel with its open value, expected revenue, number of open deals and number of contacts.
- Its deals in a table, with an "Add deal" button that starts the form with this organization filled in.

### Form

The rules every form follows are in [layout.md](layout.md), Forms.

| Form | Fields (* required) |
|---|---|
| Organization | Name*, Website, Industry (with suggestions), Notes |

## Deleting

How deleting works everywhere is in [layout.md](layout.md), Deleting.

- **Organization:** "Delete Harbour Logistics? This also deletes its 3 deals and their 14 activities. Its 5 contacts stay, with no organization."

## API

The API's conventions are in [platform.md](platform.md), API. Every request needs the person to be signed in, and every organization returned names who added it and who last changed it ([sign-in.md](sign-in.md), API).

| Request | What it does |
|---|---|
| `GET /api/organizations` | Every organization, with its contact count, open deal count and open value |
| `POST /api/organizations` | Adds one |
| `GET /api/organizations/{id}` | One organization, with its contacts and deals |
| `PATCH`, `DELETE /api/organizations/{id}` | Edits or deletes one |
| `GET /api/organizations/{id}/delete-impact` | The counts for the confirm dialog |
| `GET /api/organizations/industries` | The industries already used, for the form's suggestions |
