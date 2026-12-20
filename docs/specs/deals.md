# Deals

Part of the spec. [`docs/spec.md`](../spec.md) is the summary of the whole product, with the index of every area file.

The potential sales, with each one's stage, value and close date. Open one to see its details and its timeline. The board of deals is in [pipeline.md](pipeline.md).

## Decisions

- Every way of changing a deal's stage follows the same rules: dragging, the keyboard, the card's Move menu, the stage bar on the deal's page, the edit form and the Copilot ([copilot.md](copilot.md)).
- A deal can be created at any stage. Creating a deal writes no "Moved" entry. A deal created at Won still makes its main contact a customer, and one created at Lost can have a reason.
- Won and Lost deals have a fixed probability, 100% and 0%. Probability can be edited only on open deals.
- A lost reason belongs to the deal only while it's Lost. It's cleared if the deal moves to another stage, and the timeline keeps the reason given at the time.
- A deal's main contact can be any contact. The picker lists the contacts at the deal's organization first.
- A new deal goes to the top of its column. So does a deal moved without a chosen place, from the edit form, the Move menu, the stage bar or the Copilot.
- Every deal has a close date. A new open deal's close date starts at 30 days from today. A deal added at Won or Lost, or changed to one of them in the form, starts at today.
- Money is stored as a whole number of US cents, so later work such as invoices can use cents. Deal values are entered and shown in whole US dollars, from $0 to $1,000,000,000.

## Data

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

Indexes: `deals(organization_id)`, `deals(contact_id)` and `deals(stage, position)`.

Each deal also records who added it and who last changed it. A move counts as a change, made by whoever moved it ([sign-in.md](sign-in.md), Data).

The columns every table has, and how the database works, are in [platform.md](platform.md), Data.

## Rules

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

The dashboard's own figures are in [dashboard.md](dashboard.md), and the follow-up figures in [activities.md](activities.md).

## Screens

### Deals table

It works like every table ([layout.md](layout.md), Tables).

| Table | Columns | Search covers |
|---|---|---|
| Deals | Name, Organization, Main contact, Stage, Value, Probability, Expected revenue, Close date | Name, organization, main contact, stage |

On the deals table, a late deal's close date shows a "Late" badge.

While the Copilot's panel is open, the table leaves out Probability and Expected revenue, so it fits beside the panel. Both follow from the stage and value, and the deal's page shows them ([layout.md](layout.md), Layout).

### Deal page

- The header holds the name, stage badge, a "Late" badge when it's late, and the organization and main contact as links, with Edit and Delete buttons.
- Under it, who added it and who last changed it ([sign-in.md](sign-in.md), Who added it).
- A stage bar shows the six stages in order, with the current one marked. Choosing another stage moves the deal, by click or by keyboard. Choosing Lost asks for the reason.
- A details panel holds the value, probability, expected revenue, close date, the lost reason when it's Lost, and notes.
- The timeline, with the "Log activity" form at its top ([activities.md](activities.md)).

### Form

The rules every form follows are in [layout.md](layout.md), Forms.

| Form | Fields (* required) |
|---|---|
| Deal | Name*, Organization* (searchable picker), Main contact (searchable picker, can be empty), Stage, Value in US dollars*, Probability % (fills in from the stage, open stages only), Close date* (a date field), Lost reason (shown only at Lost), Notes |

## Deleting

How deleting works everywhere is in [layout.md](layout.md), Deleting.

- **Deal:** "Delete Harbour Logistics support renewal? This also deletes its 8 activities, including its changes of stage."

## API

The API's conventions are in [platform.md](platform.md), API. Every request needs the person to be signed in, and every deal returned names who added it and who last changed it ([sign-in.md](sign-in.md), API).

| Request | What it does |
|---|---|
| `GET /api/deals` | Every deal, with its organization's and main contact's names, expected revenue and late flag |
| `POST`, `GET`, `PATCH`, `DELETE /api/deals[/{id}]` and `GET .../delete-impact` | As for organizations. A `PATCH` that changes the stage follows the move rules |
| `POST /api/deals/{id}/move` | Body: `stage`, `index` (its place in the column, optional) and `lost_reason` (optional). Follows the move rules |
| `GET /api/deals/{id}/timeline` | The deal's timeline |
