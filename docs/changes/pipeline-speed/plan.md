# Plan: a quicker pipeline

## Files

- `frontend/src/crm/pipeline/columnPaging.ts` (new): `useColumnPaging`, which keeps how many cards each column shows. It gives the cards to show (always including a card being dragged), `showUpTo` for a card moved further down, and `showMore`, which shows 25 more and focuses the first of them.
- `frontend/src/crm/pipeline/Board.tsx`: shows each column's visible cards, and calls `showUpTo` on a drop and on a Move menu choice.
- `frontend/src/crm/pipeline/Column.tsx`: takes the column's `total` for the count, "No deals" and the Move menu's "Move down", and draws the "Show more" button.
- `frontend/src/crm/pipeline/DealCard.tsx`: `focusCardSoon` moves here from `PipelinePage.tsx`, so the board can use it too.
- `frontend/src/crm/crm.css`: the button's style, like the column's "+" button.
- `frontend/src/crm/pipeline/PipelinePage.test.tsx`: tests for a column of 30 cards.
- `docs/spec.md`: long columns, in sections 4, 7 and 9.

## Order

1. Measure where the time goes: the server, or drawing the cards.
2. Show 25 cards a column, then measure again.
3. Unit tests, spec, `npm run check`.

## Considered and dropped

Building each card's Move menu only when it's opened saved about a quarter of the time. But Radix watches for keyboard use only once a menu exists, so pressing Enter on the menu button would no longer focus "Move to New". Showing 25 cards a column was enough on its own, so the menus stay as they are.

## Risks

- A card moved below the cards shown could disappear: `showUpTo` covers drops and the Move menu, and a test covers "Move down" on the 25th card.
- The keyboard's arrow keys reach only the cards shown, since hidden cards aren't drop targets. "Show more" reaches the rest.

## Proof

- The speed test, locally and on GitHub: Pipeline opened in 286 ms locally, down from 673 ms.
- The new unit tests, and every existing pipeline, keyboard and end-to-end test.
