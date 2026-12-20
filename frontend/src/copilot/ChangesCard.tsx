import { Check, Minus, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Link } from 'react-router';
import { Button } from '../components/Button';
import {
  CANCELLED,
  cardHeading,
  confirmLabel,
  outcomeSummary,
  type ChangeOutcome,
  type ChangesCard as Card,
} from './conversation';
import type { LinePart } from './tools';

function Line({ parts }: { parts: LinePart[] }) {
  return (
    <span>
      {parts.map((part, index) =>
        typeof part === 'string' ? (
          part
        ) : (
          <Link key={index} to={part.href}>
            {part.text}
          </Link>
        ),
      )}
    </span>
  );
}

const OUTCOME_WORDS: Record<ChangeOutcome['status'], string> = {
  made: 'Made',
  refused: 'Refused',
  'not made': 'Not made',
};

function OutcomeMark({ outcome }: { outcome?: ChangeOutcome }) {
  if (!outcome) return null;
  const Icon = { made: Check, refused: X, 'not made': Minus }[outcome.status];
  return (
    <span className={`changes-card__mark changes-card__mark--${outcome.status.replace(' ', '-')}`}>
      <Icon size={14} aria-hidden="true" />
      <span className="visually-hidden">{OUTCOME_WORDS[outcome.status]}: </span>
    </span>
  );
}

/** The changes the Copilot proposes, in plain words, with one Confirm for them all. */
export function ChangesCard({
  card,
  onDecide,
}: {
  card: Card;
  onDecide: (decision: 'confirm' | 'cancel') => void;
}) {
  const confirmRef = useRef<HTMLButtonElement>(null);
  const waiting = card.state === 'waiting';
  const headingId = `${card.id}-heading`;

  useEffect(() => {
    if (waiting) confirmRef.current?.focus();
  }, [waiting]);

  return (
    <section className="changes-card" aria-labelledby={headingId}>
      <h3 id={headingId} className="changes-card__heading">
        {cardHeading(card.lines.length)}
      </h3>
      <ul className="changes-card__lines">
        {card.lines.map((line, index) => (
          <li key={index}>
            <OutcomeMark outcome={card.outcomes?.[index]} />
            <Line parts={line} />
          </li>
        ))}
      </ul>
      {waiting ? (
        <div className="changes-card__actions">
          <Button ref={confirmRef} variant="primary" size="sm" onClick={() => onDecide('confirm')}>
            {confirmLabel(card.lines.length)}
          </Button>
          <Button size="sm" onClick={() => onDecide('cancel')}>
            Cancel
          </Button>
        </div>
      ) : (
        <p className="changes-card__result">
          {card.state === 'cancelled' ? CANCELLED : outcomeSummary(card.outcomes ?? [])}
        </p>
      )}
    </section>
  );
}
