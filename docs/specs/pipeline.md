# Pipeline

Part of the spec. [`docs/spec.md`](../spec.md) is the summary of the whole product, with the index of every area file.

The deals as cards on a board, one column per stage, moved by dragging or by keyboard. Every move follows the move rules in [deals.md](deals.md), Rules. The board's look in mockup B is in [look-and-feel.md](look-and-feel.md), Chosen design.

## Screen

- Under the page heading, with its "New deal" button that adds a deal at New, is a Midnight summary panel. It holds four figures: the open pipeline's total value, its expected revenue, the number of open deals, and the number running late, marked with a Raspberry dot. Beside them, a bar splits the open value by stage, with each stage's name and short value under it.
- **Columns:** one per stage, in order. Each column heading shows:
  - the stage name in a badge in the stage's tint, with Won in Midnight with white text;
  - the number of deals;
  - a "+" button that opens the form with that stage chosen, labeled "Add deal at Negotiation" and so on for screen readers;
  - the total value;
  - the expected revenue, or "Last 90 days" for Won and Lost.
- **Won and Lost columns:** with a few thousand deals, most are won or lost, and showing them all would be slow and hard to use. So the Won and Lost columns show deals closed in the last 90 days, say so in their headings, and link to the deals table for the rest. Their totals cover the same 90 days. The four open columns show every open deal.
- **With the Copilot panel open,** the page is 400 pixels narrower, and the columns keep at least 190 pixels each, so the board scrolls sideways. The summary band above it puts its split by stage under the four figures, so its stage keys still fit. Without it, the six columns fit with no sideways scrolling from 1280 pixels up ([layout.md](layout.md), Layout).
- **Changes made through the Copilot** show on the board as soon as they're confirmed: the board's data is fetched again, so a moved deal appears in its new column ([copilot.md](copilot.md), Confirming changes).
- **Column panels:** each column's cards sit on a rounded gray-blue panel, `#E3EAEC` in light mode and `#0A3140` in dark mode.
- **Cards:** white in light mode and black in dark mode, each showing the deal name (up to two lines), the organization, the main contact, the value and the close date.
  - A late deal's card has a Raspberry "Late" badge, and its close date is in Raspberry text.
  - An open deal's card ends with a thin bar in the stage's color, showing its probability of close.
  - A lost deal's card shows its reason.
  - Clicking a card opens the deal.
- **Dragging:** a card can be dragged to any place in any column, with dnd-kit. A drag starts after the pointer moves 5 pixels, so a click still opens the deal. A space opens where the card will land.
- **Updates:** the totals change the moment a card is dropped, and the server is told at the same time. If the server refuses the move, the card goes back and a message says why. Moves made before an earlier one is saved are each saved, and once none is waiting the board shows the server's version, which includes other people's moves. A move's place is taken in the column as the server has it, so if someone else has changed the column meanwhile, the card lands at that place among the cards there now ([layout.md](layout.md), Several people at once).
- **A drop on Lost** is the one exception to telling the server at once: the server is told when the reason dialog closes, so the reason is part of the single "Moved to Lost" entry, which can't be edited later. Escape counts as Skip, which sends the move.
- **Lost:** dropping a card on Lost leaves it there and opens a dialog: "Why was this deal lost?" It has a text box and two buttons, "Save reason" and "Skip". Escape means Skip. Either way the deal is Lost.
- **Empty columns:** a column with no cards says "No deals" and still takes drops.
- **Long columns:** a column shows its first 25 cards, so a board with hundreds of deals still opens quickly. Under them, a button such as "Show 25 more of 60" shows the next 25 and moves focus to the first of them. A card moved by dragging or by its Move menu to a place further down stays in sight. The column's count and figures always cover all its deals, and the keyboard's arrow keys move a card among the cards shown.

## Keyboard

The keyboard rules for every page are in [layout.md](layout.md), Keyboard and accessibility.

- **Pipeline, by keyboard:**
  - Tab reaches each card.
  - Space picks a card up, the arrow keys move it between columns and up and down within one, Space drops it, and Escape puts it back. This uses dnd-kit's keyboard support.
  - Each card also has a "Move" menu button, with "Move to New", "Move to Qualified" and the other stages, plus "Move up" and "Move down".
  - Each move is announced to screen readers, such as "Moved Harbour support renewal to Negotiation, position 2 of 5". So is picking a card up, and putting it back with Escape.

## API

The API's conventions are in [platform.md](platform.md), API. Every request needs the person to be signed in ([sign-in.md](sign-in.md), API).

| Request | What it does |
|---|---|
| `GET /api/pipeline` | The board: open deals and the last 90 days of won and lost deals, in order, with the totals |
