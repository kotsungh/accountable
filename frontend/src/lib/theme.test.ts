import { act, renderHook } from '@testing-library/react';
import {
  THEME_STORAGE_KEY,
  currentTheme,
  savedChoice,
  setThemeChoice,
  startTheme,
  themeChoice,
  useTheme,
  useThemeChoice,
} from './theme';

/** Stands in for the device's light or dark setting, which can change while the page is open. */
function fakeDevice(dark: boolean) {
  let isDark = dark;
  const listeners = new Set<() => void>();
  vi.stubGlobal('matchMedia', (media: string) => ({
    media,
    get matches() {
      return isDark;
    },
    addEventListener: (_type: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_type: string, listener: () => void) => listeners.delete(listener),
  }));
  return {
    turn(dark: boolean) {
      isDark = dark;
      listeners.forEach((listener) => listener());
    },
  };
}

function breakLocalStorage() {
  const fail = () => {
    throw new DOMException('Local storage is turned off', 'SecurityError');
  };
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(fail);
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(fail);
}

let stop: () => void = () => {};

afterEach(() => {
  stop();
  vi.restoreAllMocks();
});

function start() {
  stop = startTheme();
}

describe('theme', () => {
  it('is System with nothing saved, and follows the device', () => {
    fakeDevice(true);
    start();
    expect(savedChoice()).toBe('system');
    expect(currentTheme()).toBe('dark');
  });

  it('follows a change in the device setting while the choice is System', () => {
    const device = fakeDevice(false);
    start();
    expect(currentTheme()).toBe('light');
    act(() => device.turn(true));
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
    act(() => device.turn(false));
    expect(currentTheme()).toBe('light');
  });

  it('keeps a chosen mode when the device changes', () => {
    const device = fakeDevice(false);
    start();
    setThemeChoice('dark');
    device.turn(false);
    expect(currentTheme()).toBe('dark');
  });

  it.each([
    ['light', false, 'light'],
    ['dark', false, 'dark'],
    ['system', true, 'dark'],
  ] as const)('saves %s, shows it at once and reads it back', (choice, deviceDark, shown) => {
    fakeDevice(deviceDark);
    start();
    setThemeChoice(choice);
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe(choice);
    expect(currentTheme()).toBe(shown);
    start();
    expect(themeChoice()).toBe(choice);
    expect(currentTheme()).toBe(shown);
  });

  it("carries over the old dark mode button's choice", () => {
    fakeDevice(false);
    localStorage.setItem(THEME_STORAGE_KEY, 'dark');
    start();
    expect(themeChoice()).toBe('dark');
    expect(currentTheme()).toBe('dark');
  });

  it('treats a saved value it does not know as System', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'sepia');
    expect(savedChoice()).toBe('system');
  });

  it('follows the device when local storage throws, and still switches for this visit', () => {
    fakeDevice(true);
    breakLocalStorage();
    start();
    expect(currentTheme()).toBe('dark');

    setThemeChoice('light');
    expect(themeChoice()).toBe('light');
    expect(currentTheme()).toBe('light');
  });

  it('works without a way to ask the device, as light', () => {
    vi.stubGlobal('matchMedia', undefined);
    start();
    expect(currentTheme()).toBe('light');
  });

  it('redraws components that use it on a switch', () => {
    fakeDevice(false);
    start();
    const { result } = renderHook(() => [useTheme(), useThemeChoice()]);
    expect(result.current).toEqual(['light', 'system']);

    act(() => setThemeChoice('dark'));
    expect(result.current).toEqual(['dark', 'dark']);
  });
});
