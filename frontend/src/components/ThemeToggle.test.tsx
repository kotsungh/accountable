import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeToggle } from './ThemeToggle';

function renderToggle() {
  render(<ThemeToggle />);
  return screen.getByRole('button', { name: 'Dark mode' });
}

function icon(button: HTMLElement) {
  return button.querySelector('[data-icon]')?.getAttribute('data-icon');
}

describe('ThemeToggle', () => {
  it('is named "Dark mode", and is off at first', () => {
    const button = renderToggle();
    expect(button).toHaveAttribute('aria-pressed', 'false');
    expect(document.documentElement).not.toHaveAttribute('data-theme', 'dark');
  });

  it('switches to dark mode with a click', async () => {
    const button = renderToggle();
    await userEvent.click(button);
    expect(button).toHaveAttribute('aria-pressed', 'true');
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
  });

  it.each(['{Enter}', ' '])('switches with %j from the keyboard, and keeps focus', async (key) => {
    const button = renderToggle();
    await userEvent.tab();
    expect(button).toHaveFocus();

    await userEvent.keyboard(key);
    expect(button).toHaveAttribute('aria-pressed', 'true');
    expect(button).toHaveFocus();
  });

  it('changes its tooltip and icon with the mode', async () => {
    const button = renderToggle();
    expect(button).toHaveAttribute('title', 'Switch to dark mode');
    expect(icon(button)).toBe('moon');

    await userEvent.click(button);
    expect(button).toHaveAttribute('title', 'Switch to light mode');
    expect(icon(button)).toBe('sun');
  });

  it('switches back to light mode', async () => {
    const button = renderToggle();
    await userEvent.click(button);
    await userEvent.click(button);
    expect(button).toHaveAttribute('aria-pressed', 'false');
    expect(document.documentElement).toHaveAttribute('data-theme', 'light');
    expect(button).toHaveAttribute('title', 'Switch to dark mode');
  });
});
