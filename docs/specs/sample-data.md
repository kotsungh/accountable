# Sample data

Part of the spec. [`docs/spec.md`](../spec.md) is the summary of the whole product, with the index of every area file.

## Decisions

- Sample data dates are set relative to the day the data is created. The same data is created every time.
- The sample companies and people are invented. Their websites and emails use the reserved `.example` domain, so no real business is named.
- The sample data was added by no one: its records and activities have no `created_by` or `updated_by`, and show "Sample data" where a name would be ([sign-in.md](sign-in.md)). The same goes for the large data set.
- Supabase starts with the sample data, loaded when the backend first finds its database empty ([platform.md](platform.md), Data).

## The data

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
