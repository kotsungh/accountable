import { useDroppable } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { Plus } from 'lucide-react';
import type { CSSProperties } from 'react';
import { Link } from 'react-router';
import { formatMoney } from '../../lib/format';
import { isOpenStage, stageInfo } from '../stages';
import type { ColumnFigures, Deal, Stage } from '../types';
import { DealCard } from './DealCard';
import { CARDS_PER_STEP } from './columnPaging';
import type { MoveChoice } from './MoveMenu';

export const columnId = (stage: Stage) => `column:${stage}`;

type Props = {
  stage: Stage;
  /** The cards shown, the column's first `total` or fewer. */
  deals: Deal[];
  total: number;
  figures: ColumnFigures;
  onAdd: (stage: Stage) => void;
  onOpen: (deal: Deal) => void;
  onMenuMove: (deal: Deal, choice: MoveChoice) => void;
  onShowMore: () => void;
};

export function Column(props: Props) {
  const { stage, deals, total, figures, onAdd, onOpen, onMenuMove, onShowMore } = props;
  const info = stageInfo(stage);
  const { setNodeRef, isOver } = useDroppable({ id: columnId(stage), data: { type: 'container' } });
  const open = isOpenStage(stage);
  const headingId = `column-heading-${stage}`;

  return (
    <section className="column" aria-labelledby={headingId} data-stage={stage}>
      <div className="column__head">
        <div className="column__title">
          <h2
            id={headingId}
            className="chip"
            style={
              { '--chip-tint': info.colors.tint, '--chip-ink': info.colors.ink } as CSSProperties
            }
          >
            {info.label}
          </h2>
          <span
            className="column__count num"
            aria-label={`${figures.count} ${figures.count === 1 ? 'deal' : 'deals'}`}
          >
            {figures.count}
          </span>
          <button
            type="button"
            className="column__add"
            onClick={() => onAdd(stage)}
            aria-label={`Add deal at ${info.label}`}
          >
            <Plus size={16} aria-hidden="true" />
          </button>
        </div>
        <p className="column__value num">{formatMoney(figures.value_cents)}</p>
        <p className="column__sub">
          {open ? (
            <>Expected {formatMoney(figures.expected_revenue_cents)}</>
          ) : (
            <>
              Last 90 days · <Link to="/deals">All in Deals</Link>
            </>
          )}
        </p>
      </div>
      <div
        ref={setNodeRef}
        className={
          isOver && deals.length === 0 ? 'column__cards column__cards--over' : 'column__cards'
        }
        data-testid={`column-${stage}`}
      >
        <SortableContext
          id={columnId(stage)}
          items={deals.map((d) => d.id)}
          strategy={verticalListSortingStrategy}
        >
          {deals.map((deal, index) => (
            <DealCard
              key={deal.id}
              deal={deal}
              index={index}
              count={total}
              onOpen={onOpen}
              onMenuMove={onMenuMove}
            />
          ))}
        </SortableContext>
        {total === 0 && <p className="column__empty">No deals</p>}
        {total > deals.length && (
          <button type="button" className="column__more" onClick={onShowMore}>
            Show {Math.min(CARDS_PER_STEP, total - deals.length)} more of {total - deals.length}
          </button>
        )}
      </div>
    </section>
  );
}
