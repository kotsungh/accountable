import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { ConfirmDelete } from '../../components/ConfirmDelete';
import { PageHeader } from '../../components/PageHeader';
import { Panel } from '../../components/Panel';
import { formatDate, formatMoney } from '../../lib/format';
import { useNotify } from '../../lib/notify';
import { useDocumentTitle } from '../../lib/useDocumentTitle';
import { NotFoundPage } from '../../pages/NotFoundPage';
import { fetchDeleteImpact, useContact, useDeleteContact, useTimeline } from '../api';
import { LogActivity } from '../components/LogActivity';
import { AddedBy } from '../components/AddedBy';
import { QueryState } from '../components/QueryState';
import { RecordHeaderActions } from '../components/RecordHeaderActions';
import { LateBadge, StageBadge, StatusBadge } from '../components/StageBadge';
import { Timeline } from '../components/Timeline';
import { contactDeleteMessage } from '../deleteMessages';
import { ContactFormDialog } from '../forms/ContactForm';
import { useRecordId } from '../useRecordId';

export function ContactPage() {
  const id = useRecordId();
  if (Number.isNaN(id)) return <NotFoundPage what="contact" />;
  return <Contact id={id} key={id} />;
}

function Contact({ id }: { id: number }) {
  const navigate = useNavigate();
  const notify = useNotify();
  const [deleted, setDeleted] = useState(false);
  const query = useContact(id, { enabled: !deleted });
  const timeline = useTimeline('contacts', id, { enabled: !deleted && query.isSuccess });
  useDocumentTitle(query.data?.name);
  const remove = useDeleteContact();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);

  return (
    <div className="page">
      <QueryState query={query} what="contact">
        {(contact) => (
          <>
            <PageHeader
              back={{ to: '/contacts', label: 'Contacts' }}
              title={contact.name}
              badges={<StatusBadge status={contact.status} />}
              subtitle={
                <>
                  {contact.job_title && <span>{contact.job_title}</span>}
                  {contact.organization_id ? (
                    <Link to={`/organizations/${contact.organization_id}`}>
                      {contact.organization_name}
                    </Link>
                  ) : (
                    <span>No organization</span>
                  )}
                </>
              }
              note={<AddedBy record={contact} />}
              actions={
                <RecordHeaderActions
                  onEdit={() => setEditing(true)}
                  onDelete={() => setDeleting(true)}
                />
              }
            />
            <div className="record-grid">
              <div className="record-side">
                <Panel title="Details">
                  <dl className="details">
                    <div>
                      <dt>Email</dt>
                      <dd>
                        {contact.email ? (
                          <a href={`mailto:${contact.email}`}>{contact.email}</a>
                        ) : (
                          <span className="muted">None</span>
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt>Phone</dt>
                      <dd>{contact.phone ?? <span className="muted">None</span>}</dd>
                    </div>
                    <div>
                      <dt>Notes</dt>
                      <dd className="notes">
                        {contact.notes ?? <span className="muted">No notes yet.</span>}
                      </dd>
                    </div>
                  </dl>
                </Panel>
                <Panel title="Deals" subtitle="Where they're the main contact">
                  {contact.deals.length === 0 ? (
                    <p className="muted">No deals yet.</p>
                  ) : (
                    <ul className="deal-list">
                      {contact.deals.map((deal) => (
                        <li key={deal.id}>
                          <div className="deal-list__top">
                            <Link to={`/deals/${deal.id}`}>{deal.name}</Link>
                            <StageBadge stage={deal.stage} />
                          </div>
                          <div className="deal-list__meta">
                            <span className="num">{formatMoney(deal.value_cents)}</span>
                            <span className={deal.is_late ? 'num late-text' : 'num muted'}>
                              {formatDate(deal.close_date)}
                            </span>
                            {deal.is_late && <LateBadge />}
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </Panel>
              </div>
              <Panel
                title="Timeline"
                subtitle="Including their deals, newest first"
                className="record-main"
              >
                <h3 className="log-heading">Log activity</h3>
                <LogActivity contactId={contact.id} />
                <QueryState query={timeline}>
                  {(entries) => <Timeline entries={entries} showDeal />}
                </QueryState>
              </Panel>
            </div>
            <ContactFormDialog open={editing} onOpenChange={setEditing} contact={contact} />
            <ConfirmDelete
              open={deleting}
              onOpenChange={setDeleting}
              noun="contact"
              loadMessage={async () =>
                contactDeleteMessage(await fetchDeleteImpact('contacts', contact.id))
              }
              onConfirm={async () => {
                setDeleted(true);
                try {
                  await remove.mutateAsync(contact.id);
                } catch (error) {
                  setDeleted(false);
                  throw error;
                }
                notify.saved('Contact deleted');
                navigate('/contacts');
              }}
            />
          </>
        )}
      </QueryState>
    </div>
  );
}
