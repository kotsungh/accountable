import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { User } from 'lucide-react';
import type { CSSProperties, KeyboardEvent } from 'react';
import { formatDate, formatMoney } from '../../lib/format';
import { LateBadge } from '../components/StageBadge';
import { isOpenStage, stageInfo, stageLabel } from '../stages';
import type { Deal } from '../types';
import { MoveMenu, type MoveChoice } from './MoveMenu';

export const cardElementId = (dealId: number) => `deal-card-${dealId}`;

/** Focuses a card once React has drawn it, such as after a move or "Show more". */
export function focusCardSoon(dealId: number) {
  requestAnimationFrame(() =>
    requestAnimationFrame(() => document.getElementById(cardElementId(dealId))?.focus()),
  );
}

/** What a card shows: name, organization, main contact, value and close date. */
export function CardBody({ deal }: { deal: Deal }) {
  const open = isOpenStage(deal.stage);
  return (
    <>
      <h3 className="card__name">{deal.name}</h3>
      <p className="card__org">{deal.organization_name}</p>
      <div className="card__mid">
        <span className={deal.contact_name ? 'card__who' : 'card__who card__who--none'}>
          {deal.contact_name ? (
            <>
              <User size={13} aria-hidden="true" />
              {deal.contact_name}
            </>
          ) : (
            'No main contact'
          )}
        </span>
        {deal.is_late && <LateBadge />}
      </div>
      {deal.stage === 'lost' && deal.lost_reason && (
        <p className="card__reason">
          <b>Reason:</b> {deal.lost_reason}
        </p>
      )}
      <div className="card__foot">
        <span className="num card__value">{formatMoney(deal.value_cents)}</span>
        <span className={deal.is_late ? 'num card__date card__date--late' : 'num card__date'}>
          {!open && (deal.stage === 'won' ? 'Won ' : 'Lost ')}
          {formatDate(deal.close_date).replace(/, \d{4}$/, (y) => (open ? y : ''))}
        </span>
      </div>
      {open && (
        <div className="card__meter" aria-hidden="true">
          <span
            style={{
              width: `${deal.probability}%`,
              background: stageInfo(deal.stage).colors.solid,
            }}
          />
        </div>
      )}
    </>
  );
}

function cardLabel(deal: Deal): string {
  const parts = [deal.name, deal.organization_name, formatMoney(deal.value_cents)];
  if (isOpenStage(deal.stage))
    parts.push(`${deal.probability}% probability`, `closes ${formatDate(deal.close_date)}`);
  else parts.push(`${stageLabel(deal.stage)} ${formatDate(deal.close_date)}`);
  if (deal.is_late) parts.push('late');
  if (deal.lost_reason && deal.stage === 'lost') parts.push(`reason: ${deal.lost_reason}`);
  return parts.join(', ');
}

type Props = {
  deal: Deal;
  index: number;
  count: number;
  onOpen: (deal: Deal) => void;
  onMenuMove: (deal: Deal, choice: MoveChoice) => void;
};

export function DealCard({ deal, index, count, onOpen, onMenuMove }: Props) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: deal.id,
    data: { type: 'card' },
  });
  const style: CSSProperties = { transform: CSS.Translate.toString(transform), transition };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={isDragging ? 'card-shell card-shell--placeholder' : 'card-shell'}
      data-deal-id={deal.id}
    >
      <div
        {...attributes}
        {...listeners}
        role="button"
        tabIndex={0}
        id={cardElementId(deal.id)}
        className={deal.is_late ? 'card card--late' : 'card'}
        aria-roledescription="deal card"
        aria-label={cardLabel(deal)}
        onClick={() => onOpen(deal)}
        onKeyDown={(event: KeyboardEvent<HTMLDivElement>) => {
          listeners?.onKeyDown?.(event);
          if (event.key === 'Enter' && !event.defaultPrevented) onOpen(deal);
        }}
      >
        <CardBody deal={deal} />
      </div>
      <MoveMenu
        dealName={deal.name}
        stage={deal.stage}
        index={index}
        count={count}
        onMove={(choice) => onMenuMove(deal, choice)}
        onClosed={() => document.getElementById(cardElementId(deal.id))?.focus()}
      />
    </div>
  );
}
