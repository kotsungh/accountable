import { useMemo } from 'react';
import { toast } from 'sonner';
import { errorMessage } from '../api/client';

/** The one way to show a short message, such as "Deal saved". Messages are announced to screen readers. */
export function useNotify() {
  return useMemo(
    () => ({
      saved: (message: string) => toast.success(message),
      info: (message: string) => toast(message),
      failed: (error: unknown) => toast.error(errorMessage(error)),
    }),
    [],
  );
}
