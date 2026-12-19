import { Moon, Sun } from 'lucide-react';
import { setTheme, useTheme } from '../lib/theme';

/** The moon/sun button in the top band. Its name stays "Dark mode"; `aria-pressed` says if it's on. */
export function ThemeToggle() {
  const dark = useTheme() === 'dark';
  return (
    <button
      type="button"
      className="theme-toggle"
      aria-label="Dark mode"
      aria-pressed={dark}
      title={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      onClick={() => setTheme(dark ? 'light' : 'dark')}
    >
      {dark ? (
        <Sun size={18} aria-hidden="true" data-icon="sun" />
      ) : (
        <Moon size={18} aria-hidden="true" data-icon="moon" />
      )}
    </button>
  );
}
