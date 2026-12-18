import { useEffect, useEffectEvent, useState } from 'react';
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
  const [busy, setBusy] = useState(false);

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

  function loadFailed(error: unknown) {
    notify.failed(error);
    onOpenChange(false);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => !busy && onOpenChange(next)}
      title={`Delete ${noun}`}
    >
      <ConfirmDeleteBody
        loadMessage={loadMessage}
        onLoadFailed={loadFailed}
        busy={busy}
        onCancel={() => onOpenChange(false)}
        onConfirm={confirm}
      />
    </Dialog>
  );
}

/** The dialog's content, mounted each time it opens, so the message is loaded afresh. */
function ConfirmDeleteBody({
  loadMessage,
  onLoadFailed,
  busy,
  onCancel,
  onConfirm,
}: {
  loadMessage: () => Promise<string>;
  onLoadFailed: (error: unknown) => void;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const [message, setMessage] = useState<string | null>(null);
  const load = useEffectEvent(loadMessage);
  const failed = useEffectEvent(onLoadFailed);

  useEffect(() => {
    let current = true;
    load().then(
      (text) => current && setMessage(text),
      (error) => current && failed(error),
    );
    return () => {
      current = false;
    };
  }, []);

  return (
    <>
      <p className="confirm__message" aria-live="polite">
        {message ?? 'Checking what else this deletes…'}
      </p>
      <div className="dialog__footer">
        <Button onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
        <Button variant="danger" onClick={onConfirm} disabled={busy || message === null}>
          Delete
        </Button>
      </div>
    </>
  );
}
