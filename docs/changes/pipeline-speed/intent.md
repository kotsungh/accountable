# Intent: a quicker pipeline

## Why

The first CI run on GitHub failed one test: with 3,000 of each record, the Pipeline page took 1,216 ms to open, over the spec's limit of under a second. Locally it took about 680 ms, while every other page took 100–430 ms. The server answers in about 12 ms. The time goes to drawing all 519 cards at once, each with its own drag handle and Move menu.

A person on a slower laptop would feel the same delay, so the fix is a quicker page, not a looser test.

## What changes

- Each pipeline column shows its first 25 cards, with a "Show 25 more of N" button for the rest.
- A card moved by dragging or by its Move menu to a place below the cards shown stays in sight.

## Done means

- The speed test passes on GitHub's runner, with its limit of a second unchanged.
- Locally, the Pipeline page opens about as quickly as the other pages.
- Counts, figures, moves, the Move menu and the keyboard work as before, and the new behavior has unit tests.
- `docs/spec.md` describes long columns.
- `npm run check` passes.
