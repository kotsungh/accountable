import { Pencil, Trash2 } from 'lucide-react';
import { Button } from '../../components/Button';

export function RecordHeaderActions({
  onEdit,
  onDelete,
}: {
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <>
      <Button icon={<Pencil size={15} aria-hidden="true" />} onClick={onEdit}>
        Edit
      </Button>
      <Button icon={<Trash2 size={15} aria-hidden="true" />} onClick={onDelete}>
        Delete
      </Button>
    </>
  );
}
