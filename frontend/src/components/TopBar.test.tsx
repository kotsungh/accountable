import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { sections } from '../sections';
import { TopBar } from './TopBar';

function renderAt(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <TopBar sections={sections} today={new Date(2026, 11, 16)} />
    </MemoryRouter>,
  );
  return within(screen.getByRole('navigation', { name: 'Sections' }));
}

describe('TopBar', () => {
  it('shows every entry in sections.ts, in order', () => {
    const nav = renderAt('/');
    expect(nav.getAllByRole('link').map((link) => link.textContent)).toEqual(
      sections.map((s) => s.name),
    );
    expect(nav.getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual(
      sections.map((s) => s.path),
    );
  });

  it('marks the current section', () => {
    const nav = renderAt('/contacts');
    expect(nav.getByRole('link', { name: 'Contacts' })).toHaveAttribute('aria-current', 'page');
    expect(nav.getByRole('link', { name: 'Dashboard' })).not.toHaveAttribute('aria-current');
  });

  it("marks the section of a record's page", () => {
    const nav = renderAt('/deals/12');
    expect(nav.getByRole('link', { name: 'Deals' })).toHaveAttribute('aria-current', 'page');
  });

  it("shows today's date", () => {
    renderAt('/');
    expect(screen.getByRole('banner')).toHaveTextContent('Wed, Dec 16, 2026');
  });
});
