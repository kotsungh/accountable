import { Link } from 'react-router';
import { Panel } from '../../components/Panel';
import { formatDateTime, formatRelative } from '../../lib/format';
import { addedByName } from '../components/AddedBy';
import { KindIcon } from '../components/KindIcon';
import { systemIconStyle } from '../components/Timeline';
import type { Dashboard } from '../types';

/** The 10 latest entries, as a timeline. */
export function RecentActivity({ data }: { data: Dashboard }) {
  return (
    <Panel title="Recent activity" subtitle="The latest 10 entries">
      {data.recent.length === 0 ? (
        <p className="empty-note">Nothing has happened yet.</p>
      ) : (
        <ol className="recent" aria-label="Recent activity">
          {data.recent.map((entry) => (
            <li
              key={entry.id}
              className={entry.is_system ? 'recent__row recent__row--system' : 'recent__row'}
            >
              <span
                className="recent__icon"
                style={entry.is_system ? systemIconStyle(entry) : undefined}
              >
                <KindIcon kind={entry.kind} size={15} />
              </span>
              <div className="recent__body">
                <p className="recent__text">{entry.description}</p>
                <p className="recent__record">
                  {entry.deal_id ? (
                    <Link to={`/deals/${entry.deal_id}`}>{entry.deal_name}</Link>
                  ) : (
                    <Link to={`/contacts/${entry.contact_id}`}>{entry.contact_name}</Link>
                  )}
                </p>
              </div>
              <p className="recent__when">
                {addedByName(entry)},{' '}
                <time dateTime={entry.occurred_at} title={formatDateTime(entry.occurred_at)}>
                  {formatRelative(entry.occurred_at)}
                </time>
              </p>
            </li>
          ))}
        </ol>
      )}
    </Panel>
  );
}
