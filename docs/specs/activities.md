# Activities, timelines and follow-ups

Part of the spec. [`docs/spec.md`](../spec.md) is the summary of the whole product, with the index of every area file.

Activities and follow-ups can be logged on contacts and deals, and show on their timelines. The dashboard's follow-ups and recent activity are in [dashboard.md](dashboard.md).

## Decisions

- An activity belongs to exactly one contact or one deal.
- A contact's timeline follows each deal's current main contact. If a deal's main contact changes, the deal's entries move to the new contact's timeline.
- "Today" is the date where the person is. The browser sends its time zone with every request, and the server works out today's date in it, for follow-ups, late deals and the dashboard alike. A request without a time zone, or with one the server doesn't know, uses UTC. A follow-up due today counts as upcoming. "The next 7 days" means today and the 7 days after it.

## Data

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

Indexes: `activities(contact_id, occurred_at)`, `activities(deal_id, occurred_at)` and `activities(follow_up_date)`.

Each activity also records who added it and who last changed it ([sign-in.md](sign-in.md), Data). An entry Accountable writes is added by the person whose action wrote it, such as the person who moved the deal.

The columns every table has, and how the database works, are in [platform.md](platform.md), Data.

## Rules

### Figures

- **Overdue follow-up:** not done, and its date is before today.
- **Upcoming follow-up:** not done, and due today or in the 7 days after.

### Timelines

- A deal's timeline shows its own entries.
- A contact's timeline shows their own entries, plus the entries on every deal where they're the main contact. Each deal entry names its deal and links to it.
- Entries are newest first, by `occurred_at`, then by newest `id`.
- Logged activities can be edited and deleted. The server refuses to edit or delete `stage_change` and `status_change` entries, and the screens offer no way to.

The entries Accountable writes when a deal moves are in [deals.md](deals.md), Moving a deal to another stage.

## Screens

### Log activity form and timeline

- **The form:** type (Note, Call, Email or Meeting), description, when it happened (starts as now), and an optional follow-up date. Then "Save".
- **Timeline entries:** each shows an icon for its type, the description, the date and time, who added it, such as "Maria Lopez" or "Sample data", and on a contact's timeline the deal it's on. Entries Accountable wrote name the person whose action wrote them. If an entry has a follow-up, it shows the date with a badge: "Overdue" (Raspberry), "Upcoming" (Cerulean, for any date from today on) or "Done".
- **Logged entries** also have "Mark done" (when there's a follow-up), Edit and Delete.
- **Entries Accountable wrote** have a distinct icon, a lighter style and no actions.

## API

The API's conventions are in [platform.md](platform.md), API. Every request needs the person to be signed in, and every activity returned names who added it and who last changed it ([sign-in.md](sign-in.md), API). The timelines are read through `GET /api/contacts/{id}/timeline` ([contacts.md](contacts.md)) and `GET /api/deals/{id}/timeline` ([deals.md](deals.md)).

| Request | What it does |
|---|---|
| `POST /api/activities` | Logs an activity on one contact or deal. Activities carry the name of their record's organization: the deal's, or else the contact's |
| `PATCH`, `DELETE /api/activities/{id}` | Edits it, including marking its follow-up done, or deletes it. Logged activities only |
