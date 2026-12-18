import { addDays, format, parseISO } from 'date-fns';
import type { PlainDate } from '../lib/format';
import { isOpenStage, STAGES, usualProbability } from './stages';
import type { ColumnFigures, Deal, FollowUpState, Pipeline, PipelineTotals, Stage } from './types';

/** "The next 7 days" is today and the 7 days after it. */
export const UPCOMING_DAYS = 7;

/** An open deal whose close date is before today. */
export function isLate(deal: Pick<Deal, 'stage' | 'close_date'>, today: PlainDate): boolean {
  return isOpenStage(deal.stage) && deal.close_date < today;
}

export function followUpState(
  date: PlainDate | null,
  done: boolean,
  today: PlainDate,
): FollowUpState | null {
  if (!date) return null;
  if (done) return 'done';
  if (date < today) return 'overdue';
  const lastUpcoming = format(addDays(parseISO(today), UPCOMING_DAYS), 'yyyy-MM-dd');
  return date <= lastUpcoming ? 'upcoming' : 'later';
}

/** Value times probability, in whole cents, rounded half up, as the server does. */
export function expectedRevenueCents(valueCents: number, probability: number): number {
  return Math.floor((valueCents * probability + 50) / 100);
}

export function columnFigures(deals: Deal[]): ColumnFigures {
  return {
    count: deals.length,
    value_cents: deals.reduce((sum, d) => sum + d.value_cents, 0),
    expected_revenue_cents: deals.reduce((sum, d) => sum + d.expected_revenue_cents, 0),
  };
}

export function boardTotals(columns: Pipeline['columns']): PipelineTotals {
  const open = columns.filter((c) => isOpenStage(c.stage)).flatMap((c) => c.deals);
  return {
    open_count: open.length,
    open_value_cents: open.reduce((sum, d) => sum + d.value_cents, 0),
    expected_revenue_cents: open.reduce((sum, d) => sum + d.expected_revenue_cents, 0),
    late_count: open.filter((d) => d.is_late).length,
  };
}

/** Where a card is on the board: its column and its place in it. */
export function findCard(
  board: Pipeline,
  dealId: number,
): { stage: Stage; index: number; deal: Deal } | null {
  for (const column of board.columns) {
    const index = column.deals.findIndex((d) => d.id === dealId);
    if (index >= 0) return { stage: column.stage, index, deal: column.deals[index] };
  }
  return null;
}

/**
 * The board after a card moves to `toIndex` in `toStage`, where `toIndex` is the card's final
 * place in that column. Follows the server's move rules, so the totals change the moment the
 * card is dropped: a new stage takes its usual probability, Won and Lost close today, and the
 * lost reason is cleared on leaving Lost.
 */
export function moveOnBoard(
  board: Pipeline,
  dealId: number,
  toStage: Stage,
  toIndex: number,
  today: PlainDate,
): Pipeline {
  const from = findCard(board, dealId);
  if (!from) return board;
  let deal = from.deal;
  if (toStage !== from.stage) {
    const probability = usualProbability(toStage);
    deal = {
      ...deal,
      stage: toStage,
      probability,
      expected_revenue_cents: expectedRevenueCents(deal.value_cents, probability),
      close_date: isOpenStage(toStage) ? deal.close_date : today,
      lost_reason: toStage === 'lost' ? deal.lost_reason : null,
    };
    deal = { ...deal, is_late: isLate(deal, today) };
  }
  const columns = board.columns.map((column) => {
    let deals = column.deals;
    if (column.stage === from.stage) deals = deals.filter((d) => d.id !== dealId);
    if (column.stage === toStage) {
      const at = Math.max(0, Math.min(toIndex, deals.length));
      deals = [...deals.slice(0, at), deal, ...deals.slice(at)];
    }
    if (deals === column.deals) return column;
    const numbered = deals.map((d, position) => (d.position === position ? d : { ...d, position }));
    return { ...column, deals: numbered, ...columnFigures(numbered) };
  });
  return { ...board, columns, totals: boardTotals(columns) };
}

/** The stages in board order, for the keyboard and the Move menu. */
export const BOARD_ORDER: Stage[] = STAGES.map((s) => s.key);
