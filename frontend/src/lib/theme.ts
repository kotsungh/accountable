import { useSyncExternalStore } from 'react';

export type Theme = 'light' | 'dark';

/** Where this browser keeps the choice. The script in index.html reads the same key. */
export const THEME_STORAGE_KEY = 'accountable.theme';

const listeners = new Set<() => void>();

/** The saved choice, or light mode when there's none or local storage can't be read. */
export function savedTheme(): Theme {
  try {
    return localStorage.getItem(THEME_STORAGE_KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

/** The mode on screen. index.html sets it from the saved choice before the page first draws. */
export function currentTheme(): Theme {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}

function show(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  listeners.forEach((listener) => listener());
}

/**
 * Shows the saved choice. The script in index.html has already done this before the first draw;
 * the app does it again as it starts, so the two can't disagree.
 */
export function applySavedTheme() {
  show(savedTheme());
}

/** Switches the whole page at once, and saves the choice when local storage allows it. */
export function setTheme(theme: Theme) {
  show(theme);
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // The mode still changes for this visit.
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The mode on screen, redrawing the component when it changes. */
export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, currentTheme);
}
