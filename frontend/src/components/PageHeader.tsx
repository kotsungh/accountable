import type { ReactNode } from 'react';
import { ChevronLeft } from 'lucide-react';
import { Link } from 'react-router';

type Props = {
  title: ReactNode;
  /** Shown after the title, such as a badge. */
  badges?: ReactNode;
  subtitle?: ReactNode;
  /** A line in small muted text under the subtitle, such as who added the record. */
  note?: ReactNode;
  actions?: ReactNode;
  /** A link back to the section, on a record's page. */
  back?: { to: string; label: string };
};

export function PageHeader({ title, badges, subtitle, note, actions, back }: Props) {
  return (
    <div className="page-header">
      <div>
        {back && (
          <Link to={back.to} className="page-header__crumb">
            <ChevronLeft size={14} aria-hidden="true" />
            {back.label}
          </Link>
        )}
        <div className="page-header__title">
          <h1 tabIndex={-1} id="page-heading">
            {title}
          </h1>
          {badges}
        </div>
        {subtitle && <div className="page-header__sub">{subtitle}</div>}
        {note}
      </div>
      {actions && <div className="page-header__actions">{actions}</div>}
    </div>
  );
}
