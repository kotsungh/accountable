# Status

The MVP is being built on the `mvp` branch, one stage at a time. There's no app to run yet.

## Plan: done

`docs/intent.md` was updated after an interview with the student. It now covers which links are required, what deleting does to linked records, each stage's usual probability, close dates for won and lost deals, follow-ups due in the next 7 days, contact timelines that include their deals, and the sample business: a small company selling B2B software and services. It also adds four things: a meeting activity type, a won deal making its contact a customer, an optional lost reason, and notes on contacts and deals. The reset command now asks first. Done also means keyboard use, the current Google Chrome (other browsers come later), speed with a few thousand records, and checks at 1280 and 1920 pixels wide.

## Design: in progress

`docs/spec.md` is written: the data, rules, screens, look and feel, keyboard use, how it's built, sample data and tests. The student answered its six concerns: Chrome only for now, Won and Lost columns showing the last 90 days, readable badge colors, stage colors, one-time setup of Node.js and uv, and no undo for a move to Won. `docs/TECH_STACK.md` and `docs/intent.md` were updated to match.

Three mockups of the dashboard and pipeline are in `docs/mockups/`, each an HTML file with a full-page Playwright screenshot beside it, taken at 1280 pixels wide. All three use the same sample data, from `docs/mockups/shared.js`:

- **A, Ledger** (`a-ledger.html`): calm white panels, a funnel drawn as a true funnel, and a card mid-drag on the pipeline.
- **B, Midnight** (`b-midnight.html`): a Midnight top bar and a dark panel holding the headline figures and revenue chart, and a card's Move menu open on the pipeline.
- **C, Desk** (`c-desk.html`): follow-ups and recent activity in a column on the right, a short summary line in Instrument Serif, pipeline columns in pale stage colors, and a card picked up from the keyboard.

The student chose mockup B, Midnight. `docs/spec.md` records the choice, and its dashboard, pipeline, colors and chart rules now describe mockup B.

## Next

Build: write `docs/plan.md` from `docs/intent.md` and `docs/spec.md`.
