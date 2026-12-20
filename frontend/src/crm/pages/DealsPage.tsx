import type { ColumnDef } from '@tanstack/react-table';
import { Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { Button } from '../../components/Button';
import { ConfirmDelete } from '../../components/ConfirmDelete';
import { DataTable } from '../../components/DataTable';
import { PageHeader } from '../../components/PageHeader';
import { Panel } from '../../components/Panel';
import { formatDate, formatMoney, formatPercent } from '../../lib/format';
import { useNotify } from '../../lib/notify';
import type { SearchField } from '../../lib/search';
import { useDocumentTitle } from '../../lib/useDocumentTitle';
import { fetchDeleteImpact, useDeals, useDeleteDeal } from '../api';
import { QueryState } from '../components/QueryState';
import { RowActions } from '../components/RowActions';
import { LateBadge, StageBadge } from '../components/StageBadge';
import { dealDeleteMessage } from '../deleteMessages';
import { DealFormDialog } from '../forms/DealForm';
import { STAGES, stageLabel } from '../stages';
import type { Deal } from '../types';

const searchFields: SearchField<Deal>[] = [
  (d) => d.name,
  (d) => d.organization_name,
  (d) => d.contact_name,
  (d) => stageLabel(d.stage),
];
const STAGE_ORDER = Object.fromEntries(STAGES.map((s, i) => [s.key, i]));

/** The columns every deals table shares: on the Deals page and on an organization's page. */
export function dealColumns({
  onEdit,
  onDelete,
  showOrganization = true,
}: {
  onEdit: (d: Deal) => void;
  onDelete: (d: Deal) => void;
  showOrganization?: boolean;
}): ColumnDef<Deal>[] {
  const columns: (ColumnDef<Deal> | false)[] = [
    {
      id: 'name',
      accessorKey: 'name',
      header: 'Name',
      meta: { isName: true },
      cell: ({ row }) => <Link to={`/deals/${row.original.id}`}>{row.original.name}</Link>,
    },
    showOrganization && {
      id: 'organization',
      accessorKey: 'organization_name',
      header: 'Organization',
      cell: ({ row }) => (
        <Link to={`/organizations/${row.original.organization_id}`}>
          {row.original.organization_name}
        </Link>
      ),
    },
    {
      id: 'contact',
      accessorFn: (d) => d.contact_name ?? '',
      header: 'Main contact',
      cell: ({ row }) =>
        row.original.contact_id ? (
          <Link to={`/contacts/${row.original.contact_id}`}>{row.original.contact_name}</Link>
        ) : (
          <span className="muted">None</span>
        ),
    },
    {
      id: 'stage',
      accessorFn: (d) => STAGE_ORDER[d.stage],
      header: 'Stage',
      cell: ({ row }) => <StageBadge stage={row.original.stage} />,
    },
    {
      id: 'value',
      accessorKey: 'value_cents',
      header: 'Value',
      meta: { numeric: true },
      cell: ({ getValue }) => <span className="num">{formatMoney(getValue<number>())}</span>,
    },
    {
      id: 'probability',
      accessorKey: 'probability',
      header: 'Probability',
      meta: { numeric: true, optional: true },
      cell: ({ getValue }) => <span className="num">{formatPercent(getValue<number>())}</span>,
    },
    {
      id: 'expected',
      accessorKey: 'expected_revenue_cents',
      header: 'Expected revenue',
      meta: { numeric: true, optional: true },
      cell: ({ getValue }) => <span className="num">{formatMoney(getValue<number>())}</span>,
    },
    {
      id: 'close_date',
      accessorKey: 'close_date',
      header: 'Close date',
      cell: ({ row }) => (
        <span className={row.original.is_late ? 'close-date close-date--late' : 'close-date'}>
          <span className="num">{formatDate(row.original.close_date)}</span>
          {row.original.is_late && <LateBadge />}
        </span>
      ),
    },
    {
      id: 'actions',
      header: () => <span className="visually-hidden">Actions</span>,
      enableSorting: false,
      meta: { width: '80px' },
      cell: ({ row }) => (
        <RowActions
          name={row.original.name}
          onEdit={() => onEdit(row.original)}
          onDelete={() => onDelete(row.original)}
        />
      ),
    },
  ];
  return columns.filter(Boolean) as ColumnDef<Deal>[];
}

export function DealsPage() {
  useDocumentTitle('Deals');
  const query = useDeals();
  const notify = useNotify();
  const remove = useDeleteDeal();
  const [editing, setEditing] = useState<Deal | null | 'new'>(null);
  const [deleting, setDeleting] = useState<Deal | null>(null);
  const columns = useMemo(() => dealColumns({ onEdit: setEditing, onDelete: setDeleting }), []);

  return (
    <div className="page">
      <PageHeader
        title="Deals"
        subtitle="Every sale in progress, won or lost"
        actions={
          <Button
            variant="primary"
            icon={<Plus size={16} aria-hidden="true" />}
            onClick={() => setEditing('new')}
          >
            New deal
          </Button>
        }
      />
      <Panel>
        <QueryState query={query}>
          {(deals) => (
            <DataTable
              data={deals}
              columns={columns}
              noun="deals"
              label="Deals"
              getRowId={(d) => String(d.id)}
              searchFields={searchFields}
            />
          )}
        </QueryState>
      </Panel>
      <DealFormDialog
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
        deal={editing === 'new' ? null : editing}
      />
      <ConfirmDelete
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        noun="deal"
        loadMessage={async () => dealDeleteMessage(await fetchDeleteImpact('deals', deleting!.id))}
        onConfirm={async () => {
          await remove.mutateAsync(deleting!.id);
          notify.saved('Deal deleted');
        }}
      />
    </div>
  );
}
