import { act, renderHook } from '@testing-library/react';
import {
  THEME_STORAGE_KEY,
  applySavedTheme,
  currentTheme,
  savedTheme,
  setTheme,
  useTheme,
} from './theme';

function breakLocalStorage() {
  const fail = () => {
    throw new DOMException('Local storage is turned off', 'SecurityError');
  };
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(fail);
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(fail);
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('theme', () => {
  it('is light mode with nothing saved', () => {
    expect(savedTheme()).toBe('light');
    applySavedTheme();
    expect(currentTheme()).toBe('light');
    expect(document.documentElement).toHaveAttribute('data-theme', 'light');
  });

  it('reads back a saved dark choice', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'dark');
    expect(savedTheme()).toBe('dark');
    applySavedTheme();
    expect(currentTheme()).toBe('dark');
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
  });

  it('ignores a saved value it does not know', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'sepia');
    expect(savedTheme()).toBe('light');
  });

  it('saves the choice and shows it at once', () => {
    setTheme('dark');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');

    setTheme('light');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');
    expect(document.documentElement).toHaveAttribute('data-theme', 'light');
  });

  it('uses light mode, and still switches, when local storage throws', () => {
    breakLocalStorage();
    expect(savedTheme()).toBe('light');

    setTheme('dark');
    expect(currentTheme()).toBe('dark');
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
  });

  it('redraws components that use it on a switch', () => {
    const { result } = renderHook(() => useTheme());
    expect(result.current).toBe('light');

    act(() => setTheme('dark'));
    expect(result.current).toBe('dark');

    act(() => setTheme('light'));
    expect(result.current).toBe('light');
  });
});
