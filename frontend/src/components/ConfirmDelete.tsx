import { useEffect, useState } from 'react';
import { useNotify } from '../lib/notify';
import { Button } from './Button';
import { Dialog } from './Dialog';

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** What's being deleted, such as "organization", for the title. */
  noun: string;
  /** The message, worked out from the server's counts of the linked records. */
  loadMessage: () => Promise<string>;
  onConfirm: () => Promise<unknown>;
};

/** Asks before deleting, and says what happens to the linked records. */
export function ConfirmDelete({ open, onOpenChange, noun, loadMessage, onConfirm }: Props) {
  const notify = useNotify();
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    let current = true;
    setMessage(null);
    loadMessage().then(
      (text) => current && setMessage(text),
      (error) => {
        if (!current) return;
        notify.failed(error);
        onOpenChange(false);
      },
    );
    return () => {
      current = false;
    };
    // Load once each time the dialog opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  async function confirm() {
    setBusy(true);
    try {
      await onConfirm();
      onOpenChange(false);
    } catch (error) {
      notify.failed(error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !busy && onOpenChange(next)} title={`Delete ${noun}`}>
      <p className="confirm__message" aria-live="polite">
        {message ?? 'Checking what else this deletes…'}
      </p>
      <div className="dialog__footer">
        <Button onClick={() => onOpenChange(false)} disabled={busy}>
          Cancel
        </Button>
        <Button variant="danger" onClick={confirm} disabled={busy || message === null}>
          Delete
        </Button>
      </div>
    </Dialog>
  );
}
