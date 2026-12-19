import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { ConfirmDelete } from '../../components/ConfirmDelete';
import { PageHeader } from '../../components/PageHeader';
import { Panel } from '../../components/Panel';
import { formatDate, formatMoney, formatPercent } from '../../lib/format';
import { useNotify } from '../../lib/notify';
import { useDocumentTitle } from '../../lib/useDocumentTitle';
import { NotFoundPage } from '../../pages/NotFoundPage';
import { fetchDeleteImpact, useDeal, useDeleteDeal, useMoveDeal, useTimeline } from '../api';
import { LogActivity } from '../components/LogActivity';
import { LostReasonDialog } from '../components/LostReasonDialog';
import { AddedBy } from '../components/AddedBy';
import { QueryState } from '../components/QueryState';
import { RecordHeaderActions } from '../components/RecordHeaderActions';
import { StageBar } from '../components/StageBar';
import { LateBadge, StageBadge } from '../components/StageBadge';
import { Timeline } from '../components/Timeline';
import { dealDeleteMessage } from '../deleteMessages';
import { DealFormDialog } from '../forms/DealForm';
import { isOpenStage, stageLabel } from '../stages';
import type { Stage } from '../types';
import { useRecordId } from '../useRecordId';

export function DealPage() {
  const id = useRecordId();
  if (Number.isNaN(id)) return <NotFoundPage what="deal" />;
  return <DealView id={id} key={id} />;
}

function DealView({ id }: { id: number }) {
  const navigate = useNavigate();
  const notify = useNotify();
  const [deleted, setDeleted] = useState(false);
  const query = useDeal(id, { enabled: !deleted });
  const timeline = useTimeline('deals', id, { enabled: !deleted && query.isSuccess });
  useDocumentTitle(query.data?.name);
  const remove = useDeleteDeal();
  const move = useMoveDeal();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [askingReason, setAskingReason] = useState(false);

  function moveTo(stage: Stage, lostReason: string | null = null) {
    move.mutate(
      { id, stage, lost_reason: lostReason },
      {
        onSuccess: () => notify.saved(`Moved to ${stageLabel(stage)}`),
        onError: notify.failed,
      },
    );
  }

  return (
    <div className="page">
      <QueryState query={query} what="deal">
        {(deal) => (
          <>
            <PageHeader
              back={{ to: '/deals', label: 'Deals' }}
              title={deal.name}
              badges={
                <>
                  <StageBadge stage={deal.stage} />
                  {deal.is_late && <LateBadge />}
                </>
              }
              subtitle={
                <>
                  <Link to={`/organizations/${deal.organization_id}`}>
                    {deal.organization_name}
                  </Link>
                  {deal.contact_id ? (
                    <Link to={`/contacts/${deal.contact_id}`}>{deal.contact_name}</Link>
                  ) : (
                    <span>No main contact</span>
                  )}
                </>
              }
              note={<AddedBy record={deal} />}
              actions={
                <RecordHeaderActions
                  onEdit={() => setEditing(true)}
                  onDelete={() => setDeleting(true)}
                />
              }
            />
            <StageBar
              stage={deal.stage}
              disabled={move.isPending}
              onChoose={(stage) => (stage === 'lost' ? setAskingReason(true) : moveTo(stage))}
            />
            <div className="record-grid">
              <div className="record-side">
                <Panel title="Details">
                  <dl className="details">
                    <div>
                      <dt>Value</dt>
                      <dd className="num figure">{formatMoney(deal.value_cents)}</dd>
                    </div>
                    <div>
                      <dt>Probability</dt>
                      <dd className="num">{formatPercent(deal.probability)}</dd>
                    </div>
                    <div>
                      <dt>Expected revenue</dt>
                      <dd className="num">{formatMoney(deal.expected_revenue_cents)}</dd>
                    </div>
                    <div>
                      <dt>{isOpenStage(deal.stage) ? 'Expected close date' : 'Close date'}</dt>
                      <dd className={deal.is_late ? 'num late-text' : 'num'}>
                        {formatDate(deal.close_date)}
                      </dd>
                    </div>
                    {deal.stage === 'lost' && (
                      <div>
                        <dt>Lost reason</dt>
                        <dd>
                          {deal.lost_reason ?? <span className="muted">No reason given</span>}
                        </dd>
                      </div>
                    )}
                    <div>
                      <dt>Notes</dt>
                      <dd className="notes">
                        {deal.notes ?? <span className="muted">No notes yet.</span>}
                      </dd>
                    </div>
                  </dl>
                </Panel>
              </div>
              <Panel title="Timeline" subtitle="Newest first" className="record-main">
                <h3 className="log-heading">Log activity</h3>
                <LogActivity dealId={deal.id} />
                <QueryState query={timeline}>
                  {(entries) => <Timeline entries={entries} />}
                </QueryState>
              </Panel>
            </div>
            <DealFormDialog open={editing} onOpenChange={setEditing} deal={deal} />
            <LostReasonDialog
              open={askingReason}
              dealName={deal.name}
              onDone={(reason) => {
                setAskingReason(false);
                moveTo('lost', reason);
              }}
            />
            <ConfirmDelete
              open={deleting}
              onOpenChange={setDeleting}
              noun="deal"
              loadMessage={async () => dealDeleteMessage(await fetchDeleteImpact('deals', deal.id))}
              onConfirm={async () => {
                setDeleted(true);
                try {
                  await remove.mutateAsync(deal.id);
                } catch (error) {
                  setDeleted(false);
                  throw error;
                }
                notify.saved('Deal deleted');
                navigate('/deals');
              }}
            />
          </>
        )}
      </QueryState>
    </div>
  );
}
