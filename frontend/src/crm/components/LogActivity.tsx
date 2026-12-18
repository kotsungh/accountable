import { useNotify } from '../../lib/notify';
import { useLogActivity } from '../api';
import { ActivityForm } from './ActivityForm';

/** The "Log activity" form at the top of a timeline. */
export function LogActivity({ contactId, dealId }: { contactId?: number; dealId?: number }) {
  const notify = useNotify();
  const log = useLogActivity();
  return (
    <ActivityForm
      compact
      submitLabel="Save"
      onSubmit={async (values) => {
        try {
          await log.mutateAsync({
            ...values,
            contact_id: contactId ?? null,
            deal_id: dealId ?? null,
          });
          notify.saved('Activity logged');
        } catch (error) {
          notify.failed(error);
          return false;
        }
      }}
    />
  );
}
