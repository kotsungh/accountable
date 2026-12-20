# Look and feel

Part of the spec. [`docs/spec.md`](../spec.md) is the summary of the whole product, with the index of every area file.

The look follows the brand skill (`.claude/skills/brand/`), which takes priority over general design guidance.

## Chosen design: mockup B, Midnight

Three mockups of the dashboard and pipeline were made on the same sample data, in `docs/mockups/`. Mockup B, Midnight, was chosen (`docs/mockups/b-midnight.html`, screenshot `b-midnight.png`). The app matches it, and the screens in the area files and this file describe it.

What the app takes from mockup B:

- A Midnight band across the top of every page, holding the wordmark and the five sections.
- On the dashboard, a large Midnight panel holding the four headline figures and the revenue chart. Under it, three panels in a row: deals won and lost, open pipeline by stage, and the sales funnel. Under those, follow-ups and recent activity side by side.
- On the pipeline, a Midnight summary panel with the board's figures and a bar showing the open value by stage. Each column has a colored stage badge, its figures, and its cards on a gray-blue panel. Each open deal's card shows a probability bar.
- The Move menu on each card, as the mockup shows it open on "Store rollout".

The search box, the Copilot button and the initials in the band came after the mockup, and use its colors for Midnight surfaces (On Midnight, below). The Copilot's panel came after it too, and uses the colors of panels, cards and stages below ([copilot.md](copilot.md), Screens).

The mockup is a guide to the look, not a pixel-exact target. Its data, its fixed date of December 16, 2026, and its captions are mockup only.

The mockup is light mode only. Dark mode keeps the same layout and changes only the colors, as Dark mode below describes.

## Fonts

- **Instrument Sans** for headings and body. Page headings 28 px semibold, panel headings 16 px semibold, body 14 px, small labels 12 px medium.
- **JetBrains Mono** for money, percentages, counts, dates in tables and cards, and the headline figures, at 32 px. Figures line up because the font is monospaced.
- **Instrument Serif** only as an accent, such as the line under the wordmark or a short message on an empty page. Never for figures or labels.
- All three come with the app, from the `@fontsource` npm packages.
- Fonts come with the app, from the `@fontsource` npm packages, instead of from Google's servers, so the app needs no font service and the tests run without an internet connection.

## Colors

In the code, colors are named by their role, not by their color: `--surface` for the page, `--panel`, `--ink`, `--ink-muted`, `--inverse` for Midnight surfaces such as the top band, `--accent` for the main button, and so on. The brand's colors are defined once, in `frontend/src/styles/palette.css`, and the roles in `frontend/src/styles/tokens.css`: first for light mode, then for dark mode, under `data-theme="dark"` on the page's root element. Screens, components and charts use only the roles, so they follow the mode with no colors of their own.

The tables below are light mode. Dark mode is after them.

| Use | Color |
|---|---|
| Page background | `#F0F4F5` |
| Panels and cards | White, rounded (12 px panels, 10 px cards, 8 px buttons and fields), no outline. A soft shadow at most |
| Text | Midnight `#073B4C` |
| Muted text | `#4A6B75` (5.2 to 1 on the page background) |
| Main button | Sea Green `#06D6A0`, Midnight text |
| Other buttons | White, Midnight text |
| Delete button | `#CD123F`, white text |
| Keyboard focus ring | Cerulean `#118AB2`, 2 px, offset 2 px |
| Late, overdue | Raspberry |
| Upcoming | Cerulean |

Colors for stages and statuses. There are six stages and five brand colors, so the four open stages take the brand's order: New Sea Green, Qualified Marigold, Proposal Coral and Negotiation Cerulean. Won is Midnight, the brand's ink, and Lost is Raspberry. The same colors are used on the board, in the funnel and in the charts.

White text on Cerulean has a contrast of 3.96 to 1, and on Raspberry 3.62 to 1, but small text needs 4.5 to 1 (WCAG AA). So the solid colors are used for chart marks, color dots and large figures, and small text, such as badges, uses a pale tint of the color with a darker shade of it for the text. The Delete button uses a darker Raspberry, `#CD123F`, with white text.

| Meaning | Solid color (dots, chart marks, large figures) | Badge: tint and text |
|---|---|---|
| New | Sea Green `#06D6A0` | `#D7F8F0`, text `#037D5D` |
| Qualified | Marigold `#FFC145` | `#FFF5E1`, text `#946200` |
| Proposal | Coral `#F78C6B` | `#FEEDE7`, text `#C8380B` |
| Negotiation | Cerulean `#118AB2` | `#D9ECF3`, text `#0E7191` |
| Won | Midnight `#073B4C` | Midnight, white text |
| Lost | Raspberry `#EF476F` | `#FCE2E8`, text `#CD123F` |
| Lead | Coral | As Proposal |
| Qualified (contact) | Marigold | As Qualified |
| Customer | Sea Green | As New |

Every text color in these tables passes 4.5 to 1 on white, on the page background and on its tint.

On Midnight (the top band, the dashboard's panel and the pipeline's summary):

| Use | Color |
|---|---|
| Figures and headings | White (12.1 to 1) |
| Labels | Sea Mist `#CDD8DB` (8.3 to 1) |
| Notes and chart axis labels | `#9FB6BD` (5.7 to 1) |
| Chart grid lines | `#1D4C5C` |
| The revenue line | Sea Mist. Won's color is the brand's ink, and Sea Mist is the ink on dark backgrounds |
| The search box | A `#04232E` field, set into the band, rounded 8 px with no outline. Text Sea Mist (11.2 to 1), placeholder and icon `#9FB6BD` (7.7 to 1) |
| The initials | Sea Green, with Midnight text (6.4 to 1) |
| The Copilot button | Sea Mist icon and label. White on the pale pill of the current section while the panel is open |

These Midnight surfaces look the same in both modes.

## Dark mode

Dark mode follows the brand's dark surfaces: a `#04232E` page with black panels and cards. The layout, shapes, fonts and words are the same as in light mode. Sea Mist is the ink, and the bright colors are lightened for small text instead of darkened.

| Use | Color |
|---|---|
| Page background | `#04232E` |
| Panels, cards, dialogs and messages | Black `#000000`, with the same rounding and no outline |
| Menus, pickers, the search list and chart tooltips | Midnight `#073B4C`, so they stand out from the black panels and cards they open over. White in light mode, like panels |
| Pipeline column panels | `#0A3140` |
| Field borders and table lines | `#2A5666` |
| Text | Sea Mist `#CDD8DB` (14.4 to 1 on black, 11.2 on the page) |
| Muted text | `#9FB6BD` (9.9 to 1 on black, 7.7 on the page, 6.5 on column panels) |
| Links | Light Cerulean `#5CB8D9` (9.3 to 1 on black) |
| Main button | Sea Green `#06D6A0`, Midnight text, as in light mode |
| Other buttons | Midnight `#073B4C`, Sea Mist text (8.3 to 1) |
| Delete button | `#CD123F`, white text (5.6 to 1), as in light mode |
| Keyboard focus ring | Light Cerulean `#5CB8D9`, 2 px, offset 2 px (at least 5.3 to 1 on every dark surface, Midnight included) |
| Late, overdue | Light Raspberry `#F7849F` for text, Raspberry for dots |
| Upcoming | Light Cerulean `#5CB8D9` |
| Behind an open dialog | Black at 60% |
| Midnight surfaces | Midnight `#073B4C`, with the same text colors as in light mode. A little lighter than the page, so they still stand out |

Stages and statuses in dark mode. Badges use a dark tint of the color with a light shade of it for the text. Won, the brand's ink, becomes Sea Mist, as the revenue line already is.

| Meaning | Solid color (dots, chart marks, large figures) | Badge: tint and text |
|---|---|---|
| New | Sea Green `#06D6A0` | `#04342A`, text `#5BE4BF` |
| Qualified | Marigold `#FFC145` | `#3A2C08`, text `#FFD47A` |
| Proposal | Coral `#F78C6B` | `#3D1F14`, text `#F9A98F` |
| Negotiation | Cerulean `#118AB2` | `#082F3D`, text `#5CB8D9` |
| Won | Sea Mist `#CDD8DB` | Sea Mist, Midnight text |
| Lost | Raspberry `#EF476F` | `#3F0F1C`, text `#F7849F` |
| Lead, Qualified (contact), Customer | As in light mode: Coral, Marigold and Sea Green | As Proposal, Qualified and New |

Every text color in these two tables passes 4.5 to 1 on black, on the page, on the column panels, on Midnight and on its own tint. The lowest is light Raspberry on Midnight, at 5.0 to 1.

Everything else follows the mode too: the charts, the dialogs, the Move menu and the pickers, the messages, the server banner, the stage bar, the timeline and the Copilot's panel. The fonts are unchanged.

## The Copilot's panel

The panel is laid out in [copilot.md](copilot.md), Screens. Its colors, by role, so both modes come for free:

| Use | Light mode | Dark mode |
|---|---|---|
| The panel | White, like every panel | Black, like every panel |
| The person's messages | Sea Green's badge tint `#D7F8F0`, Midnight text | `#04342A`, Sea Mist text |
| The Copilot's answers | Text color, no background | Text color, no background |
| Tool lines and the model's name | Muted text | Muted text |
| The card listing changes | Page background `#F0F4F5` | Page background `#04232E` |
| Messages when it can't answer | Late, overdue: Raspberry dot, text in `#CD123F` | Light Raspberry `#F7849F` |

The panel has no outline and no border along its edge where it meets the page: the gap of 16 pixels and the panel's own color set it apart.

## Charts

- The brand's colors fail some standard chart checks. Marigold and Coral are close to each other, and Sea Green, Marigold and Coral are faint on white. So every chart names its stages or series in text: direct labels, a legend, or a table beside it. Color is never the only way to tell them apart.
- Parts of a split bar, and bars side by side, have 2 pixels of space between them.
- Bars have rounded ends of 4 pixels at the value end only.
- Charts take their colors from the roles, so they change with the mode at once. On dark panels, axis labels are `#9FB6BD` and grid lines `#1D4C5C`, as on Midnight, and Won's bars and marks are Sea Mist.

## Rules from the brand

- Panels have no outline, no border along one edge, and no line across the top of the page.
- Gradients are used rarely, if at all.
- Sea Green and Marigold are never used for small text. Use their darker shades from the table above.

## Words

- Plain business English, in sentence case. Short labels: "New deal", "Log activity", "Mark done", "Save", "Cancel".
- No jargon and no exclamation marks.
- Money always shows its currency: `$48,000`. Headline figures can be shortened, `$1.2M`, with the full amount on hover and for screen readers.
- Dates read "Jan 12, 2027". Times read "2:30 PM". Recent times read "2 hours ago" or "Yesterday".

