import { Pencil, Trash2 } from 'lucide-react';

/** Edit and Delete for one row of a table. */
export function RowActions({
  name,
  onEdit,
  onDelete,
}: {
  name: string;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="row-actions">
      <button type="button" className="icon-button" onClick={onEdit} aria-label={`Edit ${name}`}>
        <Pencil size={15} aria-hidden="true" />
      </button>
      <button
        type="button"
        className="icon-button"
        onClick={onDelete}
        aria-label={`Delete ${name}`}
      >
        <Trash2 size={15} aria-hidden="true" />
      </button>
    </div>
  );
}
