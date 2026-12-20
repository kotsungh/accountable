import { Link, NavLink } from 'react-router';
import { CopilotButton } from '../copilot/CopilotButton';
import { formatDayShort } from '../lib/format';
import { SearchBox } from '../search/SearchBox';
import type { Section } from '../sections';
import { Logo } from './Logo';
import { UserMenu } from './UserMenu';

/**
 * The Midnight band across the top of every page: the wordmark and the sections, then on the
 * right the search box, today's date, the Copilot button and the signed-in person's initials.
 */
export function TopBar({ sections, today = new Date() }: { sections: Section[]; today?: Date }) {
  return (
    <header className="topbar">
      <Link to="/" className="topbar__brand" aria-label="Accountable, go to the dashboard">
        <Logo />
        <span aria-hidden="true">Accountable</span>
      </Link>
      <nav className="topbar__nav" aria-label="Sections">
        {sections.map((section) => (
          <NavLink key={section.path} to={section.path} end={section.path === '/'}>
            {section.name}
          </NavLink>
        ))}
      </nav>
      <div className="topbar__end">
        <SearchBox />
        <span className="topbar__today">
          <span className="visually-hidden">Today is </span>
          {formatDayShort(today)}
        </span>
        <CopilotButton />
        <UserMenu />
      </div>
    </header>
  );
}
