import { formatDate, formatRelative } from '../../lib/format';
import type { Stamped } from '../types';

/** Who added an entry, or "Sample data" for no one. */
export function addedByName(record: Stamped): string {
  return record.created_by_name ?? 'Sample data';
}

/** "2 hours ago", "yesterday" or "on Dec 14", to follow "Last changed by Sam Okafor". */
function changedWhen(at: string, now: Date): string {
  const relative = formatRelative(at, now);
  if (relative === 'Just now' || relative === 'Yesterday') return relative.toLowerCase();
  return relative.endsWith(' ago') ? relative : `on ${relative}`;
}

/**
 * "Added by Maria Lopez on Jan 12, 2027. Last changed by Sam Okafor 2 hours ago." The second
 * sentence shows only once someone has changed the record.
 */
export function addedByText(record: Stamped, now: Date = new Date()): string {
  const day = formatDate(record.created_at);
  const added = record.created_by_name
    ? `Added by ${record.created_by_name} on ${day}`
    : `Added with the sample data on ${day}`;
  if (!record.updated_by_name) return added;
  return `${added}. Last changed by ${record.updated_by_name} ${changedWhen(record.updated_at, now)}`;
}

/** The line under a record's header saying who added it and who last changed it. */
export function AddedBy({ record }: { record: Stamped }) {
  return <p className="added-by">{addedByText(record)}</p>;
}
