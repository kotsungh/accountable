# Intent: dark mode

## Problem

Accountable only has a light mode, and some people prefer a dark screen.

## Proposed outcome

A dark mode with a toggle on every page, across every section.

## Constraints

- Light mode stays the default, and the app remembers the choice.
- Light mode looks exactly as it does today, apart from the toggle.
- Colors stay in one place, as tokens, with no scattered overrides.
- Text in dark mode meets the same contrast rules as spec.md.
- Charts, dialogs and messages follow the mode too.
- No new dependencies unless the plan makes the case for one.

## Decisions

- **Where the choice is kept:** in this browser's local storage, with no server, database or migration change. The saved mode is applied before the page draws, so a reload in dark mode doesn't flash light first.
- **The toggle:** a moon/sun icon button at the right of the Midnight top band, beside today's date. Its name for screen readers is always "Dark mode", and it reports whether dark mode is on with `aria-pressed`. A tooltip says "Switch to dark mode" or "Switch to light mode". It works with the keyboard like every other action.
- **The dark palette:** as the brand skill says, the page is `#04232E` with black panels and cards. The Midnight surfaces (the top band, the dashboard's panel and the pipeline's summary) stay Midnight `#073B4C`, a little lighter than the page, so they still stand out, and their white, Sea Mist and `#9FB6BD` text is unchanged. Badges switch to dark tints with light text, so they keep 4.5 to 1.

## Not in this change

- Following the device's own dark mode setting.
- A layout for phones.

## Success criteria

1. npm run check passes.
2. A new end-to-end test proves that the toggle works and is remembered after a reload.
3. Screenshots of the dashboard and the pipeline in both modes are saved in docs/changes/dark-mode/.
