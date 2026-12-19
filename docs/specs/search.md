# Search

Part of the spec. [`docs/spec.md`](../spec.md) is the summary of the whole product, with the index of every area file.

A search box in the top band finds any organization, contact or deal by part of its name, from any page.

## Decisions

- Search matches names only: an organization's, a contact's or a deal's. The search boxes above the tables still search their other columns too, in the browser ([layout.md](layout.md), Tables).
- The text matches as one piece, anywhere in the name, after spaces at either end are trimmed. So "harbour sup" finds "Harbour Logistics support renewal", and "renewal harbour" doesn't.
- It ignores case for every letter, accented ones included, so "émile" finds "Émile". It doesn't ignore accents, so "emile" doesn't find "Émile".
- `%` and `_` are ordinary characters, not wildcards.
- It works the same on SQLite and Postgres.
- The search happens on the server, so it covers every record without the browser loading them all.

## Screen

- **The box** sits in the top band, after the five sections and before today's date ([layout.md](layout.md), Layout). It's 240 pixels wide and 36 pixels tall, with a magnifying glass icon and the placeholder "Search". Its name for screen readers is "Search organizations, contacts and deals". Its colors are in [look-and-feel.md](look-and-feel.md), On Midnight.
- Pressing `/` anywhere outside a text field puts focus in the box.
- **The list:** from the second character, matches appear in a list under the box, 400 pixels wide, lined up with the box's left edge. The list updates as the person types, after a pause of 200 milliseconds. Until the first answer comes, it says "Searching…".
- The list has up to three groups, in this order: Organizations, Contacts and Deals. A group with no matches is left out.
- Each group's heading shows how many match in all, such as "Contacts, 12". Under it are up to 5 matches: names that start with the text first, then the rest, each A to Z. To find one further down the group, the person types more.
- **Each match** shows:
  - an icon for its kind;
  - its name, with the matching text in semibold;
  - a second line in small muted text: an organization's industry, a contact's job title and organization, or a deal's organization and stage. Parts that are empty are left out.
- When nothing matches, the list says: No organizations, contacts or deals match "acme".
- If the search fails, the list says "Search isn't working right now. Try again." If the server can't be reached at all, the server banner shows instead ([layout.md](layout.md), Layout).
- **Opening a match:** clicking it, or choosing it and pressing Enter, opens its page, empties the box and closes the list. Clicking anywhere else closes the list and keeps the text.
- **Keyboard:** the box and its list follow the ARIA combobox pattern. Down and Up move through the matches, across groups. Enter opens the chosen one. Escape closes the list, and a second Escape empties the box. The number of matches is announced, such as "17 matches".

## Speed

With 3,000 of each kind of record, a search answers in under 300 milliseconds, like every request.

## API

The API's conventions are in [platform.md](platform.md), API.

| Request | What it does |
|---|---|
| `GET /api/search?q=acme` | Up to 5 organizations, 5 contacts and 5 deals whose names contain the text, in the order above, each with its second line, and how many of each kind match in all. Text of fewer than 2 characters, once trimmed, gets empty groups |
