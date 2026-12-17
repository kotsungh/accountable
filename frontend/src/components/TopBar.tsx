import { Link, NavLink } from 'react-router';
import { formatDayShort } from '../lib/format';
import type { Section } from '../sections';
import { Logo } from './Logo';

/** The Midnight band across the top of every page: the wordmark, the sections and today's date. */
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
      <span className="topbar__today">
        <span className="visually-hidden">Today is </span>
        {formatDayShort(today)}
      </span>
    </header>
  );
}
