import { Check } from 'lucide-react';
import type { CSSProperties } from 'react';
import { STAGES } from '../stages';
import type { Stage } from '../types';

type Props = {
  stage: Stage;
  onChoose: (stage: Stage) => void;
  disabled?: boolean;
};

/** The six stages in order, with the current one marked. Choosing another moves the deal. */
export function StageBar({ stage, onChoose, disabled }: Props) {
  const current = STAGES.findIndex((s) => s.key === stage);
  return (
    <div className="stage-bar" role="group" aria-label="Stage">
      {STAGES.map((info, index) => {
        const isCurrent = info.key === stage;
        const reached = info.open && current < 4 && index < current;
        return (
          <button
            key={info.key}
            type="button"
            className="stage-bar__step"
            data-current={isCurrent || undefined}
            data-reached={reached || undefined}
            aria-pressed={isCurrent}
            disabled={disabled}
            style={
              {
                '--step-solid': info.colors.solid,
                '--step-tint': info.colors.tint,
                '--step-ink': info.colors.ink,
              } as CSSProperties
            }
            onClick={() => !isCurrent && onChoose(info.key)}
            aria-label={isCurrent ? `${info.label}, the current stage` : `Move to ${info.label}`}
          >
            {isCurrent && <span className="stage-bar__dot" aria-hidden="true" />}
            {reached && <Check size={14} aria-hidden="true" />}
            {info.label}
          </button>
        );
      })}
    </div>
  );
}
