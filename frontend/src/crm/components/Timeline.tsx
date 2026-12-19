import { CalendarDays, Check, Pencil, Trash2 } from 'lucide-react';
import { useState, type CSSProperties } from 'react';
import { Link } from 'react-router';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { ConfirmDelete } from '../../components/ConfirmDelete';
import { Dialog } from '../../components/Dialog';
import { formatDate, formatDateTime } from '../../lib/format';
import { useNotify } from '../../lib/notify';
import { useDeleteActivity, useUpdateActivity } from '../api';
import { stageInfo } from '../stages';
import type { Activity, Stage } from '../types';
import { ActivityForm } from './ActivityForm';
import { addedByName } from './AddedBy';
import { KindIcon } from './KindIcon';

/** The spec's three badges. A follow-up more than 7 days away is still Upcoming on a timeline. */
const FOLLOW_UP_BADGE = {
  overdue: { tone: 'late', label: 'Overdue' },
  upcoming: { tone: 'upcoming', label: 'Upcoming' },
  done: { tone: 'done', label: 'Done' },
  later: { tone: 'upcoming', label: 'Upcoming' },
} as const;

/** The color of the stage a deal moved to, for an entry Accountable wrote. */
export function systemIconStyle(entry: Activity): CSSProperties | undefined {
  if (entry.kind === 'stage_change' && entry.to_value) {
    const colors = stageInfo(entry.to_value as Stage).colors;
    return { background: colors.tint, color: colors.ink };
  }
  if (entry.kind === 'status_change') {
    return { background: 'var(--done-tint)', color: 'var(--done-ink)' };
  }
  return undefined;
}

type Props = {
  entries: Activity[];
  /** On a contact's timeline, each deal entry names its deal. */
  showDeal?: boolean;
  emptyMessage?: string;
};

/** Entries newest first. Logged entries can be marked done, edited and deleted. Entries Accountable wrote have no actions. */
export function Timeline({ entries, showDeal, emptyMessage = 'Nothing logged yet.' }: Props) {
  const notify = useNotify();
  const update = useUpdateActivity();
  const remove = useDeleteActivity();
  const [editing, setEditing] = useState<Activity | null>(null);
  const [deleting, setDeleting] = useState<Activity | null>(null);

  if (entries.length === 0) return <p className="timeline__empty">{emptyMessage}</p>;

  return (
    <>
      <ol className="timeline" aria-label="Timeline">
        {entries.map((entry) => {
          const badge = entry.follow_up_state ? FOLLOW_UP_BADGE[entry.follow_up_state] : null;
          return (
            <li
              key={entry.id}
              className={
                entry.is_system ? 'timeline__entry timeline__entry--system' : 'timeline__entry'
              }
            >
              <span
                className="timeline__icon"
                style={entry.is_system ? systemIconStyle(entry) : undefined}
              >
                <KindIcon kind={entry.kind} />
              </span>
              <div className="timeline__body">
                <p className="timeline__text">{entry.description}</p>
                <p className="timeline__meta">
                  <span className="visually-hidden">
                    {entry.is_system ? 'Written by Accountable. ' : `${entry.kind}. `}
                  </span>
                  <time dateTime={entry.occurred_at}>{formatDateTime(entry.occurred_at)}</time>
                  {` · ${addedByName(entry)}`}
                  {showDeal && entry.deal_id && entry.deal_name && (
                    <>
                      {' · '}
                      <Link to={`/deals/${entry.deal_id}`}>{entry.deal_name}</Link>
                    </>
                  )}
                </p>
                {entry.follow_up_date && badge && (
                  <p className="timeline__follow-up">
                    <CalendarDays size={14} aria-hidden="true" />
                    Follow-up {formatDate(entry.follow_up_date)}
                    <Badge tone={badge.tone}>{badge.label}</Badge>
                  </p>
                )}
              </div>
              {!entry.is_system && (
                <div className="timeline__actions">
                  {entry.follow_up_date && !entry.follow_up_done && (
                    <Button
                      size="sm"
                      variant="ghost"
                      icon={<Check size={14} aria-hidden="true" />}
                      onClick={() =>
                        update.mutate(
                          { id: entry.id, values: { follow_up_done: true } },
                          {
                            onSuccess: () => notify.saved('Follow-up marked done'),
                            onError: notify.failed,
                          },
                        )
                      }
                      aria-label={`Mark done: ${entry.description}`}
                    >
                      Mark done
                    </Button>
                  )}
                  <button
                    type="button"
                    className="icon-button"
                    onClick={() => setEditing(entry)}
                    aria-label={`Edit activity: ${entry.description}`}
                  >
                    <Pencil size={15} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="icon-button"
                    onClick={() => setDeleting(entry)}
                    aria-label={`Delete activity: ${entry.description}`}
                  >
                    <Trash2 size={15} aria-hidden="true" />
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ol>
      <Dialog
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
        title="Edit activity"
        wide
      >
        {editing && (
          <ActivityForm
            activity={editing}
            onCancel={() => setEditing(null)}
            onSubmit={async (values) => {
              try {
                await update.mutateAsync({ id: editing.id, values });
                notify.saved('Activity saved');
                setEditing(null);
              } catch (error) {
                notify.failed(error);
              }
            }}
          />
        )}
      </Dialog>
      <ConfirmDelete
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        noun="activity"
        loadMessage={async () => `Delete "${deleting?.description}"?`}
        onConfirm={async () => {
          if (!deleting) return;
          await remove.mutateAsync(deleting.id);
          notify.saved('Activity deleted');
        }}
      />
    </>
  );
}
