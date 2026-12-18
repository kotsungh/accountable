import type { UseQueryResult } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { ApiError, errorMessage } from '../../api/client';
import { Button } from '../../components/Button';
import { NotFoundPage } from '../../pages/NotFoundPage';

/** Shows loading and errors for a query, then its data. A missing record shows a "doesn't exist" page. */
export function QueryState<T>({
  query,
  what,
  children,
}: {
  query: UseQueryResult<T>;
  what?: string;
  children: (data: T) => ReactNode;
}) {
  if (query.data !== undefined) return <>{children(query.data)}</>;
  if (query.error) {
    if (what && query.error instanceof ApiError && query.error.status === 404)
      return <NotFoundPage what={what} />;
    return (
      <div className="load-error" role="alert">
        <span>{errorMessage(query.error)}</span>
        <Button size="sm" onClick={() => query.refetch()}>
          Try again
        </Button>
      </div>
    );
  }
  return <p className="loading">Loading…</p>;
}
