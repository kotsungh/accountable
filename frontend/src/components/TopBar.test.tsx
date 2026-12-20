import { screen, within } from '@testing-library/react';
import { CopilotProvider } from '../copilot/CopilotProvider';
import { sections } from '../sections';
import { fakeServer, renderWithApp } from '../test/render';
import { TopBar } from './TopBar';

function renderAt(path: string) {
  fakeServer({});
  renderWithApp(
    <CopilotProvider>
      <TopBar sections={sections} today={new Date(2026, 11, 16)} />
    </CopilotProvider>,
    { route: path },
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

  it("has the search box, today's date, the Copilot button and the initials, in that order", async () => {
    renderAt('/');
    const band = within(screen.getByRole('banner'));
    const initials = await band.findByRole('button', { name: 'Account menu, Alex Tester' });
    const search = band.getByRole('combobox', { name: 'Search organizations, contacts and deals' });
    const date = band.getByText('Wed, Dec 16, 2026');
    const follows = (a: Node, b: Node) =>
      Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
    const copilot = band.getByRole('button', { name: 'Copilot' });
    expect(follows(search, date)).toBe(true);
    expect(follows(date, copilot)).toBe(true);
    expect(follows(copilot, initials)).toBe(true);
    expect(initials).toHaveTextContent('AT');
    expect(initials).toHaveAttribute('title', 'Alex Tester');
  });
});
