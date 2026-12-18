import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { apiRequest } from '../api/client';
import type {
  Activity,
  Contact,
  ContactDetail,
  Dashboard,
  Deal,
  DeleteImpact,
  LoggedKind,
  Organization,
  OrganizationDetail,
  Pipeline,
  Stage,
  Status,
} from './types';

export const keys = {
  organizations: ['organizations'] as const,
  organization: (id: number) => ['organization', id] as const,
  industries: ['industries'] as const,
  contacts: ['contacts'] as const,
  contact: (id: number) => ['contact', id] as const,
  deals: ['deals'] as const,
  deal: (id: number) => ['deal', id] as const,
  timeline: (kind: 'contacts' | 'deals', id: number) => ['timeline', kind, id] as const,
  pipeline: ['pipeline'] as const,
  dashboard: ['dashboard'] as const,
};

type RecordKind = 'organizations' | 'contacts' | 'deals';

/** After any change, everything the CRM shows is fetched again, except the record just deleted. */
function refreshAfterChange(client: QueryClient, deleted?: { kind: RecordKind; id: number }) {
  if (deleted) {
    const single = { organizations: 'organization', contacts: 'contact', deals: 'deal' }[
      deleted.kind
    ];
    client.removeQueries({ queryKey: [single, deleted.id] });
    if (deleted.kind !== 'organizations')
      client.removeQueries({ queryKey: ['timeline', deleted.kind, deleted.id] });
  }
  return client.invalidateQueries();
}

// Reading ------------------------------------------------------------------------------------

type Enabled = { enabled?: boolean };

export const useOrganizations = () =>
  useQuery({
    queryKey: keys.organizations,
    queryFn: () => apiRequest<Organization[]>('/organizations'),
  });

export const useOrganization = (id: number, { enabled = true }: Enabled = {}) =>
  useQuery({
    queryKey: keys.organization(id),
    queryFn: () => apiRequest<OrganizationDetail>(`/organizations/${id}`),
    enabled,
  });

export const useIndustries = () =>
  useQuery({
    queryKey: keys.industries,
    queryFn: () => apiRequest<string[]>('/organizations/industries'),
  });

export const useContacts = () =>
  useQuery({ queryKey: keys.contacts, queryFn: () => apiRequest<Contact[]>('/contacts') });

export const useContact = (id: number, { enabled = true }: Enabled = {}) =>
  useQuery({
    queryKey: keys.contact(id),
    queryFn: () => apiRequest<ContactDetail>(`/contacts/${id}`),
    enabled,
  });

export const useDeals = () =>
  useQuery({ queryKey: keys.deals, queryFn: () => apiRequest<Deal[]>('/deals') });

export const useDeal = (id: number, { enabled = true }: Enabled = {}) =>
  useQuery({ queryKey: keys.deal(id), queryFn: () => apiRequest<Deal>(`/deals/${id}`), enabled });

export const useTimeline = (
  kind: 'contacts' | 'deals',
  id: number,
  { enabled = true }: Enabled = {},
) =>
  useQuery({
    queryKey: keys.timeline(kind, id),
    queryFn: () => apiRequest<Activity[]>(`/${kind}/${id}/timeline`),
    enabled,
  });

export const usePipeline = () =>
  useQuery({ queryKey: keys.pipeline, queryFn: () => apiRequest<Pipeline>('/pipeline') });

export const useDashboard = () =>
  useQuery({ queryKey: keys.dashboard, queryFn: () => apiRequest<Dashboard>('/dashboard') });

export function fetchDeleteImpact(kind: RecordKind, id: number): Promise<DeleteImpact> {
  return apiRequest<DeleteImpact>(`/${kind}/${id}/delete-impact`);
}

// Changing -----------------------------------------------------------------------------------

export type OrganizationInput = {
  name: string;
  website: string | null;
  industry: string | null;
  notes: string | null;
};
export type ContactInput = {
  name: string;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  notes: string | null;
  organization_id: number | null;
  status: Status;
};
export type DealInput = {
  name: string;
  organization_id: number;
  contact_id: number | null;
  stage: Stage;
  value_cents: number;
  probability: number | null;
  close_date: string;
  lost_reason: string | null;
  notes: string | null;
};
export type ActivityInput = {
  kind: LoggedKind;
  description: string;
  occurred_at: string;
  follow_up_date: string | null;
  contact_id?: number | null;
  deal_id?: number | null;
};
export type MoveInput = {
  id: number;
  stage: Stage;
  index?: number | null;
  lost_reason?: string | null;
};

function useSave<Input, Output>(path: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, values }: { id?: number; values: Input }) =>
      id === undefined
        ? apiRequest<Output>(path, { method: 'POST', body: values })
        : apiRequest<Output>(`${path}/${id}`, { method: 'PATCH', body: values }),
    onSuccess: () => refreshAfterChange(client),
  });
}

function useDelete(kind: RecordKind) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => apiRequest<null>(`/${kind}/${id}`, { method: 'DELETE' }),
    onSuccess: (_data, id) => refreshAfterChange(client, { kind, id }),
  });
}

export const useSaveOrganization = () =>
  useSave<Partial<OrganizationInput>, OrganizationDetail>('/organizations');
export const useDeleteOrganization = () => useDelete('organizations');
export const useSaveContact = () => useSave<Partial<ContactInput>, ContactDetail>('/contacts');
export const useDeleteContact = () => useDelete('contacts');
export const useSaveDeal = () => useSave<Partial<DealInput>, Deal>('/deals');
export const useDeleteDeal = () => useDelete('deals');

/** Moves a deal. The pipeline updates its own board first, so the board isn't fetched again until the move is saved. */
export function useMoveDeal() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, stage, index, lost_reason }: MoveInput) =>
      apiRequest<Deal>(`/deals/${id}/move`, {
        method: 'POST',
        body: { stage, index: index ?? null, lost_reason: lost_reason ?? null },
      }),
    onSettled: () => refreshAfterChange(client),
  });
}

export function useLogActivity() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (values: ActivityInput) =>
      apiRequest<Activity>('/activities', { method: 'POST', body: values }),
    onSuccess: () => refreshAfterChange(client),
  });
}

export function useUpdateActivity() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      values,
    }: {
      id: number;
      values: Partial<ActivityInput> & { follow_up_done?: boolean };
    }) => apiRequest<Activity>(`/activities/${id}`, { method: 'PATCH', body: values }),
    onSuccess: () => refreshAfterChange(client),
  });
}

export function useDeleteActivity() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => apiRequest<null>(`/activities/${id}`, { method: 'DELETE' }),
    onSuccess: () => refreshAfterChange(client),
  });
}
