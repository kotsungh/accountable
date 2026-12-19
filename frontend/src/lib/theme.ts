import { useSyncExternalStore } from 'react';

/** What's on screen. */
export type Theme = 'light' | 'dark';

/** What the person chose in the user menu. System follows the device's setting. */
export type ThemeChoice = Theme | 'system';

export const THEME_CHOICES: ThemeChoice[] = ['light', 'dark', 'system'];

/**
 * Where this browser keeps the choice. The script in index.html reads the same key. The dark
 * mode button that came before the menu saved `light` or `dark` here, so its choice carries over.
 */
export const THEME_STORAGE_KEY = 'accountable.theme';

const DARK_DEVICE = '(prefers-color-scheme: dark)';

const listeners = new Set<() => void>();

// The choice made on this visit when local storage can't keep it: the menu still works until
// the page is reloaded.
let unsavedChoice: ThemeChoice | null = null;

function isChoice(value: unknown): value is ThemeChoice {
  return THEME_CHOICES.includes(value as ThemeChoice);
}

/** The saved choice, or System when there's none or local storage can't be read. */
export function savedChoice(): ThemeChoice {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    return isChoice(saved) ? saved : 'system';
  } catch {
    return 'system';
  }
}

/** The choice in force on this visit. */
export function themeChoice(): ThemeChoice {
  return unsavedChoice ?? savedChoice();
}

function deviceIsDark(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia(DARK_DEVICE).matches;
}

/** Light or dark for a choice: System asks the device. */
export function themeFor(choice: ThemeChoice): Theme {
  if (choice === 'system') return deviceIsDark() ? 'dark' : 'light';
  return choice;
}

/** The mode on screen. index.html sets it before the page first draws. */
export function currentTheme(): Theme {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}

function show() {
  document.documentElement.dataset.theme = themeFor(themeChoice());
  listeners.forEach((listener) => listener());
}

/**
 * Shows the saved choice and follows the device's setting from then on, while the choice is
 * System. The script in index.html has already shown it before the first draw; the app does it
 * again as it starts, so the two can't disagree. Returns a function that stops following.
 */
export function startTheme(): () => void {
  unsavedChoice = null;
  show();
  if (typeof window.matchMedia !== 'function') return () => {};
  const device = window.matchMedia(DARK_DEVICE);
  const onDeviceChange = () => {
    if (themeChoice() === 'system') show();
  };
  device.addEventListener('change', onDeviceChange);
  return () => device.removeEventListener('change', onDeviceChange);
}

/** Switches the whole page at once, and saves the choice when local storage allows it. */
export function setThemeChoice(choice: ThemeChoice) {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, choice);
    unsavedChoice = null;
  } catch {
    unsavedChoice = choice;
  }
  show();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The mode on screen, redrawing the component when it changes. */
export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, currentTheme);
}

/** The person's choice, redrawing the component when it changes. */
export function useThemeChoice(): ThemeChoice {
  return useSyncExternalStore(subscribe, themeChoice);
}
