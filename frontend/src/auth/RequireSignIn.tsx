import { useQueryClient } from '@tanstack/react-query';
import { useEffect, type ReactNode } from 'react';
import { SignInScreen } from './SignInScreen';
import { startSession, useSession } from './session';

/**
 * Shows the sign-in screen in place of the page until there's a session, at any address, so a
 * link to a deal opens the deal once signed in. Signing out forgets every record loaded.
 */
export function RequireSignIn({ children }: { children: ReactNode }) {
  const { status, reason } = useSession();
  const queryClient = useQueryClient();

  useEffect(() => {
    void startSession();
  }, []);

  useEffect(() => {
    if (status === 'signed-out') queryClient.clear();
  }, [status, queryClient]);

  if (status === 'starting') return null;
  if (status === 'signed-out') return <SignInScreen reason={reason} />;
  return children;
}
