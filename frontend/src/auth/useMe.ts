import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '../api/client';

/** The signed-in person, as the user menu shows them. */
export type Me = { name: string; initials: string; email: string };

/** The signed-in person, or undefined until the server has said who they are. */
export function useMe(): Me | undefined {
  return useQuery({
    queryKey: ['me'],
    queryFn: () => apiRequest<Me>('/me'),
    staleTime: 5 * 60 * 1000,
  }).data;
}
