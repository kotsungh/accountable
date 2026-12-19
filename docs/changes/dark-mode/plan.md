# Plan: dark mode

How the change in `intent.md` is built. `docs/spec.md` already describes the product with dark mode (sections 4, 5, 6 and 9).

## Files that change

- `frontend/src/styles/palette.css`: the dark mode colors from spec section 5 (page, column panels, lines, the lighter text colors, the dark tints, black, and black with transparency for shadows and the dialog backdrop).
- `frontend/src/styles/tokens.css`: a second block, `:root[data-theme='dark']`, that sets every role again from the dark palette, plus `color-scheme: dark` so date fields and scrollbars follow. The light block is left as it is.
- `frontend/index.html`: a few lines of script in the head that apply the saved mode before the page first draws.
- `frontend/src/lib/theme.ts` (new): reads, saves and applies the mode under `accountable.theme`, falls back to light when local storage can't be read, and offers a `useTheme()` hook (`useSyncExternalStore`) so components redraw when the mode changes.
- `frontend/src/components/ThemeToggle.tsx` (new): the moon/sun button (Lucide icons, already a dependency), named "Dark mode", with `aria-pressed` and a "Switch to…" tooltip.
- `frontend/src/components/TopBar.tsx`: puts the toggle after today's date.
- `frontend/src/styles/components.css`: the toggle's look, plus messages (Sonner) given `--panel` and `--ink` so they follow the mode.
- `frontend/src/crm/dashboard/HeadlinePanel.tsx` and `WonLostChart.tsx`: call `useTheme()`, so their `token()` colors are read again after a switch.
- `frontend/src/crm/crm.css` and `components.css`, only where a role is used for the wrong meaning and looks wrong in dark mode (found in phase 3).
- `frontend/src/test/setup.ts`: clears the saved mode and `data-theme` after each test.
- Tests: `lib/theme.test.ts`, `components/ThemeToggle.test.tsx`, `styles/contrast.test.ts` (all new), `components/TopBar.test.tsx`, and `e2e/theme.spec.ts` (new).
- `docs/changes/dark-mode/`: the four screenshots. `docs/STATUS.md`: the change, once done. `docs/spec.md`: corrected only if building it shows the spec is wrong.

No backend, database or API changes, and no new dependencies.

## Order of work

**Phase 1: the dark colors.** Add the dark palette and the dark role block. Write `contrast.test.ts` first: it reads the two CSS files, works out each role's value in each mode, and checks the text and background pairs from spec section 5. It also pins today's light values, so light mode can't drift. Nothing on screen changes yet.

**Phase 2: switching.** Write `theme.ts` and its tests, then the head script, then `ThemeToggle` and its tests, then the top band. By the end the toggle works and is remembered, and most screens already follow because they use roles.

**Phase 3: everything follows.** Make the charts redraw on a switch, and style the messages. Then go through every page, dialog, menu, picker, the stage bar, the timeline and the server banner in dark mode at 1280 and 1920 pixels, and fix any role that's used for the wrong job. Check that no color is set outside `palette.css` and `tokens.css`.

**Phase 4: proof.** Write `e2e/theme.spec.ts`, take the four screenshots into `docs/changes/dark-mode/`, run `npm run check`, check by eye in Chrome, and update `docs/STATUS.md`.

## Risks

- **Charts stay in the old mode.** Recharts gets its colors as values read by `token()` when it draws, so it doesn't follow a CSS change. `useTheme()` in the two chart components makes them redraw. The end-to-end test checks a chart color after a switch.
- **A flash of light mode on reload.** In a production build, the page can draw before the app's script runs. The script in the head prevents that. It's outside unit test coverage, so the end-to-end test checks the mode is already set when the document is parsed.
- **Things outside the app's own styles.** These are Sonner's built-in light colors, native date fields and scrollbars, and Radix dialogs and menus drawn at the end of the body. Setting `data-theme` on the root element covers the portals. `color-scheme` covers the native controls, and phase 3 styles Sonner.
- **Roles used for the wrong job.** A role that looks right in light mode by chance, such as white used as text, may look wrong in dark mode. Phase 3 checks every screen by eye.
- **Light mode changes by accident.** Light values are pinned in `contrast.test.ts`. Before phase 1, save today's `tmp/layout` screenshots and compare them by eye at the end.
- **The Midnight panels don't stand out much** against the dark page (1.35 to 1). Check by eye. If needed, change the color in the palette only, then update the spec.
- **Tests leak the mode** into the next test through local storage or `data-theme`. `setup.ts` resets both.
- **The top band at 1280 pixels** gains a button. The layout test's sideways-scroll check covers it.

## Proof

Unit tests (Vitest):

- `theme.test.ts`:
  - Light mode is the default with nothing saved.
  - Reads back a saved dark choice.
  - Ignores an unknown saved value.
  - Saving writes `accountable.theme` and sets `data-theme`.
  - Light mode is used, and switching still works, when local storage throws.
  - `useTheme()` redraws on a switch.
- `ThemeToggle.test.tsx`:
  - It's named "Dark mode", with `aria-pressed` false at first.
  - A click, Enter or Space switches it, and focus stays on it.
  - The tooltip text and the icon change with the mode.
  - It switches back.
- `TopBar.test.tsx`: the toggle is in the band, after today's date.
- `contrast.test.ts`:
  - Every dark text color passes 4.5 to 1 on black, on the page, on the column panels, on Midnight and on its own tint.
  - The dark focus ring passes 3 to 1 on every surface.
  - The light role values are the same as before.
- Coverage stays at 80% or more.

End-to-end tests (Playwright, `e2e/theme.spec.ts`):

- A new visitor sees light mode, and the toggle isn't pressed.
- Switching to dark mode changes the page background to `#04232E`. After a reload it's still dark, and `data-theme` is already set when the document is parsed.
- The dark mode carries to another section, and a dialog opened in dark mode has a black panel.
- The won and lost chart's Won bars change to Sea Mist without a reload.
- Switching back to light mode is also remembered after a reload.
- Saves the dashboard and the pipeline in both modes at 1280 pixels to `tmp/theme/`. They're then copied to `docs/changes/dark-mode/` as `dashboard-light.png`, `dashboard-dark.png`, `pipeline-light.png` and `pipeline-dark.png`.
- No errors in the browser's console.

Done when `npm run check` passes, the four screenshots are in this folder, and every screen has been checked by eye in Chrome in both modes with no console errors.
