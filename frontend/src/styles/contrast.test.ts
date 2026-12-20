import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/*
 * Works out each role's color in each mode from palette.css and tokens.css, and checks the text
 * and background pairs from docs/specs/look-and-feel.md.
 */

type Declarations = Record<string, string>;

const DARK_SELECTOR = ":root[data-theme='dark']";

function readCss(name: string): string {
  // A plain path: Vite would turn `new URL(…, import.meta.url)` into an asset address.
  return readFileSync(join(dirname(fileURLToPath(import.meta.url)), name), 'utf8');
}

/** Each rule's custom properties, by selector. */
function rules(css: string): Record<string, Declarations> {
  const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const found: Record<string, Declarations> = {};
  for (const [, selector, body] of withoutComments.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
    const declarations: Declarations = {};
    for (const [, name, value] of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
      declarations[name] = value.trim();
    }
    found[selector.trim()] = declarations;
  }
  return found;
}

const palette = rules(readCss('palette.css'))[':root'];
const tokenRules = rules(readCss('tokens.css'));
const lightRoles = tokenRules[':root'];
const darkRoles = tokenRules[DARK_SELECTOR] ?? {};

const modes = {
  light: { ...palette, ...lightRoles },
  dark: { ...palette, ...lightRoles, ...darkRoles },
};

type Mode = keyof typeof modes;

function resolve(value: string, mode: Mode): string {
  return value.replace(/var\((--[\w-]+)\)/g, (_, name: string) => {
    const found = modes[mode][name];
    if (found === undefined) throw new Error(`${name} is not defined in ${mode} mode`);
    return resolve(found, mode);
  });
}

function color(role: string, mode: Mode): string {
  return resolve(`var(${role})`, mode).toLowerCase();
}

function luminance(hex: string): number {
  if (!/^#[0-9a-f]{6}$/.test(hex)) throw new Error(`${hex} is not a solid color`);
  const channels = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const [r, g, b] = channels.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(foreground: string, background: string, mode: Mode): number {
  const [lighter, darker] = [luminance(color(foreground, mode)), luminance(color(background, mode))]
    .sort((a, b) => b - a)
    .map((l) => l + 0.05);
  return lighter / darker;
}

const OPEN_AND_LOST = ['new', 'qualified', 'proposal', 'negotiation', 'lost'];

/** Text colors that appear on panels and the page, not only on their own tint. */
const TEXT_ROLES = [
  '--ink',
  '--ink-muted',
  '--link',
  '--late-ink',
  '--upcoming-ink',
  '--done-ink',
  ...OPEN_AND_LOST.map((stage) => `--stage-${stage}-ink`),
];

/** Text and the background it's drawn on: badges, buttons and the server banner. */
const TEXT_ON_FILL: [string, string][] = [
  ['--late-ink', '--late-tint'],
  ['--upcoming-ink', '--upcoming-tint'],
  ['--done-ink', '--done-tint'],
  ['--ink', '--neutral-tint'],
  ...[...OPEN_AND_LOST, 'won'].map((s): [string, string] => [
    `--stage-${s}-ink`,
    `--stage-${s}-tint`,
  ]),
  ['--ink', '--button'],
  ['--ink-on-accent', '--accent'],
  ['--ink-on-danger', '--danger'],
];

/**
 * In dark mode: black panels, the page, the pipeline's column panels, Midnight surfaces, and the
 * menus and pickers that float over panels.
 */
const DARK_SURFACES = ['--panel', '--surface', '--panel-sunken', '--inverse', '--panel-raised'];
const LIGHT_SURFACES = ['--panel', '--surface', '--panel-raised'];

const INVERSE_TEXT = ['--inverse-ink', '--inverse-label', '--inverse-note'];

/** Text set into the band: the search box's text, placeholder and icon, and the initials. */
const BAND_TEXT: [string, string][] = [
  ['--inverse-label', '--inverse-field'],
  ['--inverse-note', '--inverse-field'],
  ['--initials-ink', '--initials'],
];

describe('the band', () => {
  it.each(BAND_TEXT)('%s passes 4.5 to 1 on %s, in both modes', (ink, fill) => {
    expect(contrast(ink, fill, 'light')).toBeGreaterThanOrEqual(4.5);
    expect(contrast(ink, fill, 'dark')).toBeGreaterThanOrEqual(4.5);
  });
});

/** The Copilot's panel: the person's messages on their tint, and text on the card of changes. */
const COPILOT_TEXT: [string, string][] = [
  ['--copilot-question-ink', '--copilot-question'],
  ['--ink', '--copilot-card'],
  ['--ink-muted', '--copilot-card'],
  ['--link', '--copilot-card'],
  ['--late-ink', '--copilot-card'],
  ['--done-ink', '--copilot-card'],
];

describe("the Copilot's panel", () => {
  it.each(COPILOT_TEXT)('%s passes 4.5 to 1 on %s, in both modes', (ink, fill) => {
    expect(contrast(ink, fill, 'light')).toBeGreaterThanOrEqual(4.5);
    expect(contrast(ink, fill, 'dark')).toBeGreaterThanOrEqual(4.5);
  });

  it('shows the focus ring at 3 to 1 on the card of changes, in both modes', () => {
    expect(contrast('--focus', '--copilot-card', 'light')).toBeGreaterThanOrEqual(3);
    expect(contrast('--focus', '--copilot-card', 'dark')).toBeGreaterThanOrEqual(3);
  });
});

describe('dark mode colors', () => {
  it.each(TEXT_ROLES.flatMap((ink) => DARK_SURFACES.map((surface) => [ink, surface])))(
    '%s passes 4.5 to 1 on %s',
    (ink, surface) => {
      expect(contrast(ink, surface, 'dark')).toBeGreaterThanOrEqual(4.5);
    },
  );

  it.each(TEXT_ON_FILL)('%s passes 4.5 to 1 on %s', (ink, fill) => {
    expect(contrast(ink, fill, 'dark')).toBeGreaterThanOrEqual(4.5);
  });

  it.each(INVERSE_TEXT)('%s passes 4.5 to 1 on Midnight', (ink) => {
    expect(contrast(ink, '--inverse', 'dark')).toBeGreaterThanOrEqual(4.5);
  });

  it.each(DARK_SURFACES)('the focus ring passes 3 to 1 on %s', (surface) => {
    expect(contrast('--focus', surface, 'dark')).toBeGreaterThanOrEqual(3);
  });

  it('keeps the Midnight surfaces as they are in light mode', () => {
    for (const role of [
      '--inverse',
      '--inverse-field',
      '--initials',
      ...BAND_TEXT.flat(),
      ...INVERSE_TEXT,
    ]) {
      expect(color(role, 'dark')).toBe(color(role, 'light'));
    }
  });
});

describe('light mode colors', () => {
  it.each(TEXT_ROLES.flatMap((ink) => LIGHT_SURFACES.map((surface) => [ink, surface])))(
    '%s passes 4.5 to 1 on %s',
    (ink, surface) => {
      expect(contrast(ink, surface, 'light')).toBeGreaterThanOrEqual(4.5);
    },
  );

  it.each(TEXT_ON_FILL)('%s passes 4.5 to 1 on %s', (ink, fill) => {
    expect(contrast(ink, fill, 'light')).toBeGreaterThanOrEqual(4.5);
  });

  it('are the same as before dark mode', () => {
    const resolved = Object.fromEntries(
      Object.keys(lightRoles).map((role) => [role, resolve(`var(${role})`, 'light')]),
    );
    expect(resolved).toMatchInlineSnapshot(`
      {
        "--accent": "#06d6a0",
        "--accent-hover": "#05c493",
        "--accent-ink": "#037d5d",
        "--button": "#ffffff",
        "--button-hover": "#f0f4f5",
        "--chart-grid": "#d5dfe2",
        "--copilot-card": "#f0f4f5",
        "--copilot-question": "#d7f8f0",
        "--copilot-question-ink": "#073b4c",
        "--danger": "#cd123f",
        "--danger-hover": "#b00f36",
        "--done-ink": "#037d5d",
        "--done-tint": "#d7f8f0",
        "--focus": "#118ab2",
        "--font-mono": "'JetBrains Mono', ui-monospace, monospace",
        "--font-sans": "'Instrument Sans', system-ui, sans-serif",
        "--font-serif": "'Instrument Serif', Georgia, serif",
        "--initials": "#06d6a0",
        "--initials-ink": "#073b4c",
        "--ink": "#073b4c",
        "--ink-faint": "#8fa6ad",
        "--ink-muted": "#4a6b75",
        "--ink-on-accent": "#073b4c",
        "--ink-on-danger": "#ffffff",
        "--inverse": "#073b4c",
        "--inverse-field": "#04232e",
        "--inverse-grid": "#1d4c5c",
        "--inverse-ink": "#ffffff",
        "--inverse-label": "#cdd8db",
        "--inverse-line": "#cdd8db",
        "--inverse-note": "#9fb6bd",
        "--inverse-pill": "rgb(205 216 219 / 0.14)",
        "--inverse-raised": "#0d4a5e",
        "--late": "#ef476f",
        "--late-ink": "#cd123f",
        "--late-tint": "#fce2e8",
        "--line": "#d5dfe2",
        "--link": "#0e7191",
        "--neutral-tint": "#e3eaec",
        "--overlay": "rgb(7 59 76 / 0.45)",
        "--page-gutter": "32px",
        "--panel": "#ffffff",
        "--panel-hover": "#f0f4f5",
        "--panel-raised": "#ffffff",
        "--panel-sunken": "#e3eaec",
        "--positive": "#06d6a0",
        "--radius-card": "10px",
        "--radius-control": "8px",
        "--radius-hero": "16px",
        "--radius-panel": "12px",
        "--radius-pill": "999px",
        "--series-lost": "#ef476f",
        "--series-won": "#073b4c",
        "--shadow-hover": "0 2px 8px rgb(7 59 76 / 0.12)",
        "--shadow-raised": "0 14px 34px rgb(7 59 76 / 0.24)",
        "--shadow-soft": "0 1px 2px rgb(7 59 76 / 0.06)",
        "--space-1": "4px",
        "--space-2": "8px",
        "--space-3": "12px",
        "--space-4": "16px",
        "--space-5": "20px",
        "--space-6": "24px",
        "--space-8": "32px",
        "--stage-lost": "#ef476f",
        "--stage-lost-ink": "#cd123f",
        "--stage-lost-tint": "#fce2e8",
        "--stage-negotiation": "#118ab2",
        "--stage-negotiation-ink": "#0e7191",
        "--stage-negotiation-tint": "#d9ecf3",
        "--stage-new": "#06d6a0",
        "--stage-new-ink": "#037d5d",
        "--stage-new-tint": "#d7f8f0",
        "--stage-proposal": "#f78c6b",
        "--stage-proposal-ink": "#c8380b",
        "--stage-proposal-tint": "#feede7",
        "--stage-qualified": "#ffc145",
        "--stage-qualified-ink": "#946200",
        "--stage-qualified-tint": "#fff5e1",
        "--stage-won": "#073b4c",
        "--stage-won-ink": "#ffffff",
        "--stage-won-tint": "#073b4c",
        "--surface": "#f0f4f5",
        "--text-body": "14px",
        "--text-figure": "32px",
        "--text-label": "12px",
        "--text-page": "28px",
        "--text-panel": "16px",
        "--text-small": "13px",
        "--upcoming-ink": "#0e7191",
        "--upcoming-tint": "#d9ecf3",
      }
    `);
  });
});
