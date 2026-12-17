import { useQueryClient } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';
import { serverStatus } from '../api/client';
import { Button } from './Button';

/** Shown when the server can't be reached, with a way to try again. */
export function ServerBanner() {
  const reachable = useSyncExternalStore(serverStatus.subscribe, serverStatus.isReachable);
  const client = useQueryClient();
  if (reachable) return null;
  return (
    <div className="server-banner" role="alert">
      <span>Can't reach Accountable's server. Check that it's still running.</span>
      <Button
        size="sm"
        onClick={async () => {
          if (await serverStatus.check()) client.invalidateQueries();
        }}
      >
        Try again
      </Button>
    </div>
  );
}
