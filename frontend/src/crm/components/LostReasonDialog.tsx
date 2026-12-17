import { useId, useState } from 'react';
import { Button } from '../../components/Button';
import { Dialog } from '../../components/Dialog';

type Props = {
  open: boolean;
  dealName: string;
  /** Called once with the reason, or with null for Skip. Escape counts as Skip. */
  onDone: (reason: string | null) => void;
  returnFocusTo?: () => HTMLElement | null | undefined;
};

/** "Why was this deal lost?" The deal moves to Lost either way. */
export function LostReasonDialog({ open, dealName, onDone, returnFocusTo }: Props) {
  const id = useId();
  const [reason, setReason] = useState('');

  function finish(value: string | null) {
    setReason('');
    onDone(value);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => !next && finish(null)}
      title="Why was this deal lost?"
      description={`${dealName} moves to Lost either way. The reason is optional.`}
      returnFocusTo={returnFocusTo}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          finish(reason.trim() || null);
        }}
      >
        <div className="field">
          <label htmlFor={`${id}-reason`}>Reason</label>
          <input
            id={`${id}-reason`}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Such as: chose a cheaper supplier"
            autoComplete="off"
            autoFocus
          />
        </div>
        <div className="dialog__footer">
          <Button onClick={() => finish(null)}>Skip</Button>
          <Button type="submit" variant="primary">
            Save reason
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
