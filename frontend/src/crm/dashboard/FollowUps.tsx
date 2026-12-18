import { CalendarDays } from 'lucide-react';
import { Link } from 'react-router';
import { Panel } from '../../components/Panel';
import { formatDue } from '../../lib/format';
import { useNotify } from '../../lib/notify';
import { useUpdateActivity } from '../api';
import { KindIcon } from '../components/KindIcon';
import type { Activity, Dashboard } from '../types';

function RecordLink({ entry }: { entry: Activity }) {
  if (entry.deal_id) return <Link to={`/deals/${entry.deal_id}`}>{entry.deal_name}</Link>;
  if (entry.contact_id)
    return <Link to={`/contacts/${entry.contact_id}`}>{entry.contact_name}</Link>;
  return null;
}

function Row({ entry, overdue }: { entry: Activity; overdue: boolean }) {
  const notify = useNotify();
  const update = useUpdateActivity();
  return (
    <li className="follow-up">
      <button
        type="button"
        role="checkbox"
        aria-checked={false}
        className="follow-up__check"
        aria-label={`Mark done: ${entry.description}`}
        disabled={update.isPending}
        onClick={() =>
          update.mutate(
            { id: entry.id, values: { follow_up_done: true } },
            { onSuccess: () => notify.saved('Follow-up marked done'), onError: notify.failed },
          )
        }
      />
      <div className="follow-up__body">
        <p className="follow-up__text">
          <KindIcon kind={entry.kind} size={15} />
          {entry.description}
        </p>
        <p className="follow-up__record">
          <RecordLink entry={entry} />, {entry.organization_name ?? 'no organization'}
        </p>
      </div>
      <p className={overdue ? 'due due--overdue' : 'due due--upcoming'}>
        <CalendarDays size={14} aria-hidden="true" />
        {formatDue(entry.follow_up_date!)}
      </p>
    </li>
  );
}

/** Overdue follow-ups first, then those due in the next 7 days, each in date order. */
export function FollowUps({ data }: { data: Dashboard }) {
  const overdue = data.follow_ups.filter((f) => f.follow_up_state === 'overdue');
  const upcoming = data.follow_ups.filter((f) => f.follow_up_state === 'upcoming');
  const subtitle =
    data.follow_ups.length === 0
      ? 'Nothing due this week'
      : `${overdue.length} overdue, ${upcoming.length} due in the next 7 days`;
  return (
    <Panel title="Follow-ups" subtitle={subtitle}>
      {data.follow_ups.length === 0 ? (
        <p className="empty-note">No follow-ups due this week.</p>
      ) : (
        <>
          {overdue.length > 0 && (
            <section aria-labelledby="overdue-heading">
              <h3 id="overdue-heading" className="follow-ups__heading follow-ups__heading--overdue">
                Overdue <span className="num">{overdue.length}</span>
              </h3>
              <ul>
                {overdue.map((entry) => (
                  <Row key={entry.id} entry={entry} overdue />
                ))}
              </ul>
            </section>
          )}
          {upcoming.length > 0 && (
            <section aria-labelledby="upcoming-heading">
              <h3
                id="upcoming-heading"
                className="follow-ups__heading follow-ups__heading--upcoming"
              >
                Due in the next 7 days <span className="num">{upcoming.length}</span>
              </h3>
              <ul>
                {upcoming.map((entry) => (
                  <Row key={entry.id} entry={entry} overdue={false} />
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </Panel>
  );
}
