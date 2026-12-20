import type { ColumnDef } from '@tanstack/react-table';
import { Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Button } from '../../components/Button';
import { ConfirmDelete } from '../../components/ConfirmDelete';
import { DataTable } from '../../components/DataTable';
import { PageHeader } from '../../components/PageHeader';
import { Panel } from '../../components/Panel';
import { useNotify } from '../../lib/notify';
import type { SearchField } from '../../lib/search';
import { useDocumentTitle } from '../../lib/useDocumentTitle';
import { fetchDeleteImpact, useContacts, useDeleteContact } from '../api';
import { QueryState } from '../components/QueryState';
import { RowActions } from '../components/RowActions';
import { StatusBadge } from '../components/StageBadge';
import { contactDeleteMessage } from '../deleteMessages';
import { ContactFormDialog } from '../forms/ContactForm';
import { STATUSES } from '../stages';
import type { Contact, Status } from '../types';

const searchFields: SearchField<Contact>[] = [
  (c) => c.name,
  (c) => c.organization_name,
  (c) => c.job_title,
  (c) => c.email,
  (c) => c.phone,
];
const STATUS_ORDER: Record<Status, number> = { lead: 0, qualified: 1, customer: 2 };

function StatusFilter({ contacts, current }: { contacts: Contact[]; current: Status | null }) {
  const counts = useMemo(() => {
    const byStatus: Record<string, number> = {};
    for (const contact of contacts) byStatus[contact.status] = (byStatus[contact.status] ?? 0) + 1;
    return byStatus;
  }, [contacts]);
  const options = [
    { key: null, label: 'All', count: contacts.length },
    ...STATUSES.map((s) => ({ key: s.key, label: s.plural, count: counts[s.key] ?? 0 })),
  ];
  return (
    <nav className="segmented" aria-label="Filter by status">
      {options.map((option) => (
        <Link
          key={option.label}
          to={option.key ? `/contacts?status=${option.key}` : '/contacts'}
          aria-current={option.key === current ? 'true' : undefined}
          replace
        >
          {option.label}
          <span className="count">{option.count}</span>
        </Link>
      ))}
    </nav>
  );
}

export function ContactsPage() {
  useDocumentTitle('Contacts');
  const [params] = useSearchParams();
  const requested = params.get('status');
  const status = STATUSES.some((s) => s.key === requested) ? (requested as Status) : null;
  const query = useContacts();
  const notify = useNotify();
  const remove = useDeleteContact();
  const [editing, setEditing] = useState<Contact | null | 'new'>(null);
  const [deleting, setDeleting] = useState<Contact | null>(null);

  // Made once: new cell functions on every render would remount every cell, and focus with them.
  const columns = useMemo<ColumnDef<Contact>[]>(
    () => [
      {
        id: 'name',
        accessorKey: 'name',
        header: 'Name',
        meta: { isName: true },
        cell: ({ row }) => <Link to={`/contacts/${row.original.id}`}>{row.original.name}</Link>,
      },
      {
        id: 'organization',
        accessorFn: (c) => c.organization_name ?? '',
        header: 'Organization',
        cell: ({ row }) =>
          row.original.organization_id ? (
            <Link to={`/organizations/${row.original.organization_id}`}>
              {row.original.organization_name}
            </Link>
          ) : (
            <span className="muted">None</span>
          ),
      },
      { id: 'job_title', accessorFn: (c) => c.job_title ?? '', header: 'Job title' },
      {
        id: 'email',
        accessorFn: (c) => c.email ?? '',
        header: 'Email',
        cell: ({ row }) =>
          row.original.email ? (
            <a href={`mailto:${row.original.email}`}>{row.original.email}</a>
          ) : null,
      },
      {
        id: 'phone',
        accessorFn: (c) => c.phone ?? '',
        header: 'Phone',
        meta: { optional: true },
        cell: ({ getValue }) => <span className="nowrap">{getValue<string>()}</span>,
      },
      {
        id: 'status',
        accessorFn: (c) => STATUS_ORDER[c.status],
        header: 'Status',
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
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
        title="Contacts"
        subtitle="The people you deal with: leads, qualified contacts and customers"
        actions={
          <Button
            variant="primary"
            icon={<Plus size={16} aria-hidden="true" />}
            onClick={() => setEditing('new')}
          >
            New contact
          </Button>
        }
      />
      <Panel>
        <QueryState query={query}>
          {(contacts) => {
            const shown = status ? contacts.filter((c) => c.status === status) : contacts;
            const label = status
              ? STATUSES.find((s) => s.key === status)!.plural.toLowerCase()
              : 'contacts';
            return (
              <DataTable
                key={status ?? 'all'}
                data={shown}
                columns={columns}
                noun={label === 'qualified' ? 'qualified contacts' : label}
                label={status ? `Contacts: ${label}` : 'Contacts'}
                getRowId={(c) => String(c.id)}
                searchFields={searchFields}
                toolbar={<StatusFilter contacts={contacts} current={status} />}
              />
            );
          }}
        </QueryState>
      </Panel>
      <ContactFormDialog
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
        contact={editing === 'new' ? null : editing}
        defaults={status ? { status } : undefined}
      />
      <ConfirmDelete
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        noun="contact"
        loadMessage={async () =>
          contactDeleteMessage(await fetchDeleteImpact('contacts', deleting!.id))
        }
        onConfirm={async () => {
          await remove.mutateAsync(deleting!.id);
          notify.saved('Contact deleted');
        }}
      />
    </div>
  );
}
