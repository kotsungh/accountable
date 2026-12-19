import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { apiRequest } from '../api/client';
import type { Stage } from '../crm/types';

/** Search starts from the second character, once spaces at either end are trimmed. */
export const SHORTEST_SEARCH = 2;

type Group<T> = { total: number; matches: T[] };

export type SearchResults = {
  organizations: Group<{ id: number; name: string; industry: string | null }>;
  contacts: Group<{
    id: number;
    name: string;
    job_title: string | null;
    organization_name: string | null;
  }>;
  deals: Group<{ id: number; name: string; organization_name: string; stage: Stage }>;
};

/** Organizations, contacts and deals whose names contain the text. Off for short text. */
export function useSearch(text: string) {
  const q = text.trim();
  return useQuery({
    queryKey: ['search', q],
    queryFn: () => apiRequest<SearchResults>(`/search?q=${encodeURIComponent(q)}`),
    enabled: q.length >= SHORTEST_SEARCH,
    // The last list stays while the next answer comes, so it doesn't flash "Searching…".
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });
}
