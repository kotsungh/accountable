import { useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { errorMessage } from '../../api/client';
import { Button } from '../../components/Button';
import { PageHeader } from '../../components/PageHeader';
import { todayIso } from '../../lib/format';
import { useDocumentTitle } from '../../lib/useDocumentTitle';
import { keys, useMoveDeal, usePipeline } from '../api';
import { LostReasonDialog } from '../components/LostReasonDialog';
import { QueryState } from '../components/QueryState';
import { DealFormDialog } from '../forms/DealForm';
import { findCard, moveOnBoard } from '../rules';
import type { Deal, Pipeline, Stage } from '../types';
import { announcements } from './announcements';
import { Board } from './Board';
import { cardElementId } from './DealCard';
import type { MoveChoice } from './MoveMenu';
import { SummaryBand } from './SummaryBand';

type PendingLost = { deal: Deal; index: number };

function focusCardSoon(dealId: number) {
  requestAnimationFrame(() =>
    requestAnimationFrame(() => document.getElementById(cardElementId(dealId))?.focus()),
  );
}

export function PipelinePage() {
  useDocumentTitle('Pipeline');
  const navigate = useNavigate();
  const client = useQueryClient();
  const query = usePipeline();
  const { mutateAsync: moveDeal } = useMoveDeal();
  const [board, setBoard] = useState<Pipeline | null>(null);
  const [lost, setLost] = useState<PendingLost | null>(null);
  const [adding, setAdding] = useState<Stage | null>(null);
  const [announcement, setAnnouncement] = useState('');
  // While a move is being saved, or a lost reason asked for, the board shows the move already
  // made, so it isn't replaced by what the server sent before.
  const busy = useRef(0);
  const asking = useRef(false);
  // The card whose lost reason was asked for, so focus can go back to it after the dialog closes.
  const lostCardId = useRef<number | null>(null);

  useEffect(() => {
    if (query.data && busy.current === 0 && !asking.current) setBoard(query.data);
  }, [query.data]);

  /** Once no move is being saved or asked about, the board takes the server's latest version. */
  const takeServerBoard = useCallback(() => {
    if (busy.current !== 0 || asking.current) return;
    const latest = client.getQueryData<Pipeline>(keys.pipeline);
    if (latest) setBoard(latest);
  }, [client]);

  const send = useCallback(
    async (deal: Deal, stage: Stage, index: number, lostReason: string | null = null) => {
      busy.current += 1;
      try {
        // Each call has its own promise, so overlapping moves are each counted down. The pipeline
        // has been fetched again by the time it settles, so a refused move goes back with it.
        await moveDeal({ id: deal.id, stage, index, lost_reason: lostReason });
      } catch (error) {
        toast.error(`${deal.name} couldn't be moved. ${errorMessage(error)}`);
      } finally {
        busy.current -= 1;
        takeServerBoard();
      }
    },
    [moveDeal, takeServerBoard],
  );

  /** Move a card: the board and every total change at once, then the server hears of it. */
  const apply = useCallback(
    (deal: Deal, stage: Stage, index: number, how: 'drag' | 'menu') => {
      if (!board) return;
      const from = findCard(board, deal.id);
      if (!from) return;
      const after = moveOnBoard(board, deal.id, stage, index, todayIso());
      setBoard(after);
      const place = findCard(after, deal.id)!;
      const count = after.columns.find((c) => c.stage === stage)!.deals.length;
      const asksReason = stage === 'lost' && from.stage !== 'lost';
      if (how === 'menu') {
        setAnnouncement(announcements.moved(deal.name, { stage, index: place.index, count }));
        // The lost reason dialog takes focus, and gives it back to the card when it closes.
        if (!asksReason) focusCardSoon(deal.id);
      }
      if (asksReason) {
        // A drop on Lost waits for the reason, so the reason is part of the one "Moved to Lost" entry.
        asking.current = true;
        lostCardId.current = deal.id;
        setLost({ deal, index: place.index });
        return;
      }
      void send(deal, stage, place.index);
    },
    [board, send],
  );

  return (
    <div className="page page--pipeline">
      <PageHeader
        title="Pipeline"
        subtitle="Drag a card, or use its menu, to change its stage or its place"
        actions={
          <Button
            variant="primary"
            icon={<Plus size={16} aria-hidden="true" />}
            onClick={() => setAdding('new')}
          >
            New deal
          </Button>
        }
      />
      <QueryState query={{ ...query, data: board ?? undefined } as typeof query}>
        {(current) => (
          <>
            <SummaryBand board={current} />
            <Board
              board={current}
              onMove={(deal, stage, index) => apply(deal, stage, index, 'drag')}
              onMenuMove={(deal, choice: MoveChoice) => {
                const index = choice.index ?? 0;
                apply(deal, choice.stage, index, 'menu');
              }}
              onAdd={setAdding}
              onOpen={(deal) => navigate(`/deals/${deal.id}`)}
            />
          </>
        )}
      </QueryState>
      <p className="visually-hidden" aria-live="polite" aria-atomic="true">
        {announcement}
      </p>
      <LostReasonDialog
        open={lost !== null}
        dealName={lost?.deal.name ?? ''}
        returnFocusTo={() =>
          lostCardId.current !== null
            ? document.getElementById(cardElementId(lostCardId.current))
            : null
        }
        onDone={(reason) => {
          if (!lost) return;
          asking.current = false;
          if (reason)
            setBoard(
              (b) =>
                b && {
                  ...b,
                  columns: b.columns.map((c) => ({
                    ...c,
                    deals: c.deals.map((d) =>
                      d.id === lost.deal.id ? { ...d, lost_reason: reason } : d,
                    ),
                  })),
                },
            );
          void send(lost.deal, 'lost', lost.index, reason);
          setLost(null);
        }}
      />
      <DealFormDialog
        open={adding !== null}
        onOpenChange={(open) => !open && setAdding(null)}
        defaults={adding ? { stage: adding } : undefined}
      />
    </div>
  );
}
