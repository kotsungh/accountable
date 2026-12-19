import type { ColumnDef } from '@tanstack/react-table';
import { Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Button } from '../../components/Button';
import { ConfirmDelete } from '../../components/ConfirmDelete';
import { DataTable } from '../../components/DataTable';
import { PageHeader } from '../../components/PageHeader';
import { Panel } from '../../components/Panel';
import { formatMoney, websiteHref } from '../../lib/format';
import { useNotify } from '../../lib/notify';
import { useDocumentTitle } from '../../lib/useDocumentTitle';
import { NotFoundPage } from '../../pages/NotFoundPage';
import {
  fetchDeleteImpact,
  useDeleteContact,
  useDeleteDeal,
  useDeleteOrganization,
  useOrganization,
} from '../api';
import { AddedBy } from '../components/AddedBy';
import { QueryState } from '../components/QueryState';
import { RecordHeaderActions } from '../components/RecordHeaderActions';
import { RowActions } from '../components/RowActions';
import { StatusBadge } from '../components/StageBadge';
import {
  contactDeleteMessage,
  dealDeleteMessage,
  organizationDeleteMessage,
} from '../deleteMessages';
import { ContactFormDialog } from '../forms/ContactForm';
import { DealFormDialog } from '../forms/DealForm';
import { OrganizationFormDialog } from '../forms/OrganizationForm';
import type { Contact, Deal } from '../types';
import { useRecordId } from '../useRecordId';
import { dealColumns } from './DealsPage';

export function OrganizationPage() {
  const id = useRecordId();
  if (Number.isNaN(id)) return <NotFoundPage what="organization" />;
  return <Organization id={id} key={id} />;
}

function Organization({ id }: { id: number }) {
  const navigate = useNavigate();
  const notify = useNotify();
  const [deleted, setDeleted] = useState(false);
  const query = useOrganization(id, { enabled: !deleted });
  useDocumentTitle(query.data?.name);
  const removeOrganization = useDeleteOrganization();
  const removeContact = useDeleteContact();
  const removeDeal = useDeleteDeal();
  const [editingOrg, setEditingOrg] = useState(false);
  const [deletingOrg, setDeletingOrg] = useState(false);
  const [contactForm, setContactForm] = useState<Contact | 'new' | null>(null);
  const [dealForm, setDealForm] = useState<Deal | 'new' | null>(null);
  const [deletingContact, setDeletingContact] = useState<Contact | null>(null);
  const [deletingDeal, setDeletingDeal] = useState<Deal | null>(null);

  const contactColumns = useMemo<ColumnDef<Contact>[]>(
    () => [
      {
        id: 'name',
        accessorKey: 'name',
        header: 'Name',
        meta: { isName: true },
        cell: ({ row }) => <Link to={`/contacts/${row.original.id}`}>{row.original.name}</Link>,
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
      { id: 'phone', accessorFn: (c) => c.phone ?? '', header: 'Phone' },
      {
        id: 'status',
        accessorKey: 'status',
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
            onEdit={() => setContactForm(row.original)}
            onDelete={() => setDeletingContact(row.original)}
          />
        ),
      },
    ],
    [],
  );
  const orgDealColumns = useMemo(
    () => dealColumns({ onEdit: setDealForm, onDelete: setDeletingDeal, showOrganization: false }),
    [],
  );

  return (
    <div className="page">
      <QueryState query={query} what="organization">
        {(org) => (
          <>
            <PageHeader
              back={{ to: '/organizations', label: 'Organizations' }}
              title={org.name}
              subtitle={
                <>
                  {org.industry && <span>{org.industry}</span>}
                  {org.website && (
                    <a href={websiteHref(org.website)} target="_blank" rel="noreferrer">
                      {org.website}
                    </a>
                  )}
                </>
              }
              note={<AddedBy record={org} />}
              actions={
                <RecordHeaderActions
                  onEdit={() => setEditingOrg(true)}
                  onDelete={() => setDeletingOrg(true)}
                />
              }
            />
            <div className="record-grid record-grid--org">
              <Panel title="Notes" className="record-notes">
                {org.notes ? (
                  <p className="notes">{org.notes}</p>
                ) : (
                  <p className="muted">No notes yet.</p>
                )}
              </Panel>
              <Panel title="Open pipeline" className="record-figures">
                <dl className="figures">
                  <div>
                    <dt>Open value</dt>
                    <dd className="num">{formatMoney(org.open_value_cents)}</dd>
                  </div>
                  <div>
                    <dt>Expected revenue</dt>
                    <dd className="num">{formatMoney(org.expected_revenue_cents)}</dd>
                  </div>
                  <div>
                    <dt>Open deals</dt>
                    <dd className="num">{org.open_deal_count}</dd>
                  </div>
                  <div>
                    <dt>Contacts</dt>
                    <dd className="num">{org.contact_count}</dd>
                  </div>
                </dl>
              </Panel>
              <Panel
                title="Contacts"
                subtitle={`${org.contacts.length} ${org.contacts.length === 1 ? 'contact' : 'contacts'}`}
                className="record-wide"
                actions={
                  <Button
                    size="sm"
                    icon={<Plus size={15} aria-hidden="true" />}
                    onClick={() => setContactForm('new')}
                  >
                    Add contact
                  </Button>
                }
              >
                <DataTable
                  data={org.contacts}
                  columns={contactColumns}
                  noun="contacts"
                  label={`Contacts at ${org.name}`}
                  getRowId={(c) => String(c.id)}
                />
              </Panel>
              <Panel
                title="Deals"
                subtitle={`Open value ${formatMoney(org.open_value_cents)}, expected revenue ${formatMoney(org.expected_revenue_cents)}`}
                className="record-wide"
                actions={
                  <Button
                    size="sm"
                    icon={<Plus size={15} aria-hidden="true" />}
                    onClick={() => setDealForm('new')}
                  >
                    Add deal
                  </Button>
                }
              >
                <DataTable
                  data={org.deals}
                  columns={orgDealColumns}
                  noun="deals"
                  label={`Deals with ${org.name}`}
                  getRowId={(d) => String(d.id)}
                />
              </Panel>
            </div>
            <OrganizationFormDialog
              open={editingOrg}
              onOpenChange={setEditingOrg}
              organization={org}
            />
            <ContactFormDialog
              open={contactForm !== null}
              onOpenChange={(open) => !open && setContactForm(null)}
              contact={contactForm === 'new' ? null : contactForm}
              defaults={{ organization_id: org.id }}
            />
            <DealFormDialog
              open={dealForm !== null}
              onOpenChange={(open) => !open && setDealForm(null)}
              deal={dealForm === 'new' ? null : dealForm}
              defaults={{ organization_id: org.id }}
            />
            <ConfirmDelete
              open={deletingOrg}
              onOpenChange={setDeletingOrg}
              noun="organization"
              loadMessage={async () =>
                organizationDeleteMessage(await fetchDeleteImpact('organizations', org.id))
              }
              onConfirm={async () => {
                setDeleted(true);
                try {
                  await removeOrganization.mutateAsync(org.id);
                } catch (error) {
                  setDeleted(false);
                  throw error;
                }
                notify.saved('Organization deleted');
                navigate('/organizations');
              }}
            />
            <ConfirmDelete
              open={deletingContact !== null}
              onOpenChange={(open) => !open && setDeletingContact(null)}
              noun="contact"
              loadMessage={async () =>
                contactDeleteMessage(await fetchDeleteImpact('contacts', deletingContact!.id))
              }
              onConfirm={async () => {
                await removeContact.mutateAsync(deletingContact!.id);
                notify.saved('Contact deleted');
              }}
            />
            <ConfirmDelete
              open={deletingDeal !== null}
              onOpenChange={(open) => !open && setDeletingDeal(null)}
              noun="deal"
              loadMessage={async () =>
                dealDeleteMessage(await fetchDeleteImpact('deals', deletingDeal!.id))
              }
              onConfirm={async () => {
                await removeDeal.mutateAsync(deletingDeal!.id);
                notify.saved('Deal deleted');
              }}
            />
          </>
        )}
      </QueryState>
    </div>
  );
}
