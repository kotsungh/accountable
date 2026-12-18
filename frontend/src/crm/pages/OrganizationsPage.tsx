import type { ColumnDef } from '@tanstack/react-table';
import { Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { Button } from '../../components/Button';
import { ConfirmDelete } from '../../components/ConfirmDelete';
import { DataTable } from '../../components/DataTable';
import { PageHeader } from '../../components/PageHeader';
import { Panel } from '../../components/Panel';
import { formatMoney, websiteHref } from '../../lib/format';
import { useNotify } from '../../lib/notify';
import type { SearchField } from '../../lib/search';
import { fetchDeleteImpact, useDeleteOrganization, useOrganizations } from '../api';
import { QueryState } from '../components/QueryState';
import { RowActions } from '../components/RowActions';
import { organizationDeleteMessage } from '../deleteMessages';
import { OrganizationFormDialog } from '../forms/OrganizationForm';
import type { Organization } from '../types';
import { useDocumentTitle } from '../../lib/useDocumentTitle';

const searchFields: SearchField<Organization>[] = [
  (o) => o.name,
  (o) => o.industry,
  (o) => o.website,
];

export function OrganizationsPage() {
  useDocumentTitle('Organizations');
  const query = useOrganizations();
  const notify = useNotify();
  const remove = useDeleteOrganization();
  const [editing, setEditing] = useState<Organization | null | 'new'>(null);
  const [deleting, setDeleting] = useState<Organization | null>(null);

  // Made once: new cell functions on every render would remount every cell, and focus with them.
  const columns = useMemo<ColumnDef<Organization>[]>(
    () => [
      {
        id: 'name',
        accessorKey: 'name',
        header: 'Name',
        meta: { isName: true },
        cell: ({ row }) => (
          <Link to={`/organizations/${row.original.id}`}>{row.original.name}</Link>
        ),
      },
      { id: 'industry', accessorFn: (o) => o.industry ?? '', header: 'Industry' },
      {
        id: 'website',
        accessorFn: (o) => o.website ?? '',
        header: 'Website',
        cell: ({ row }) =>
          row.original.website ? (
            <a href={websiteHref(row.original.website)} target="_blank" rel="noreferrer">
              {row.original.website}
            </a>
          ) : null,
      },
      {
        id: 'contacts',
        accessorKey: 'contact_count',
        header: 'Contacts',
        meta: { numeric: true },
        cell: ({ getValue }) => <span className="num">{getValue<number>()}</span>,
      },
      {
        id: 'open_deals',
        accessorKey: 'open_deal_count',
        header: 'Open deals',
        meta: { numeric: true },
        cell: ({ getValue }) => <span className="num">{getValue<number>()}</span>,
      },
      {
        id: 'open_value',
        accessorKey: 'open_value_cents',
        header: 'Open value',
        meta: { numeric: true },
        cell: ({ getValue }) => <span className="num">{formatMoney(getValue<number>())}</span>,
      },
      {
        id: 'actions',
        header: () => <span className="visually-hidden">Actions</span>,
        enableSorting: false,
        meta: { width: '80px' },
        cell: ({ row }) => (
          <RowActions
            name={row.original.name}
            onEdit={() => setEditing(row.original)}
            onDelete={() => setDeleting(row.original)}
          />
        ),
      },
    ],
    [],
  );

  return (
    <div className="page">
      <PageHeader
        title="Organizations"
        subtitle="The companies you do business with"
        actions={
          <Button
            variant="primary"
            icon={<Plus size={16} aria-hidden="true" />}
            onClick={() => setEditing('new')}
          >
            New organization
          </Button>
        }
      />
      <Panel>
        <QueryState query={query}>
          {(organizations) => (
            <DataTable
              data={organizations}
              columns={columns}
              noun="organizations"
              label="Organizations"
              getRowId={(o) => String(o.id)}
              searchFields={searchFields}
            />
          )}
        </QueryState>
      </Panel>
      <OrganizationFormDialog
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
        organization={editing === 'new' ? null : editing}
      />
      <ConfirmDelete
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        noun="organization"
        loadMessage={async () =>
          organizationDeleteMessage(await fetchDeleteImpact('organizations', deleting!.id))
        }
        onConfirm={async () => {
          await remove.mutateAsync(deleting!.id);
          notify.saved('Organization deleted');
        }}
      />
    </div>
  );
}
