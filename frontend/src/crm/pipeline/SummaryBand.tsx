import { formatMoney, formatMoneyShort } from '../../lib/format';
import { OPEN_STAGES } from '../stages';
import type { Pipeline } from '../types';

/** The Midnight panel over the board: the open pipeline's figures, and its value split by stage. */
export function SummaryBand({ board }: { board: Pipeline }) {
  const { totals } = board;
  const byStage = OPEN_STAGES.map((info) => ({
    info,
    value: board.columns.find((c) => c.stage === info.key)?.value_cents ?? 0,
  }));
  const summary = byStage.map((s) => `${s.info.label} ${formatMoney(s.value)}`).join(', ');
  return (
    <section className="summary-band" aria-label="Open pipeline">
      <dl className="summary-band__figures">
        <div>
          <dt>Open pipeline</dt>
          <dd className="num" data-testid="board-open-value">
            {formatMoney(totals.open_value_cents)}
          </dd>
        </div>
        <div>
          <dt>Expected revenue</dt>
          <dd className="num" data-testid="board-expected">
            {formatMoney(totals.expected_revenue_cents)}
          </dd>
        </div>
        <div>
          <dt>Open deals</dt>
          <dd className="num" data-testid="board-open-count">
            {totals.open_count}
          </dd>
        </div>
        <div>
          <dt>Running late</dt>
          <dd className="num summary-band__late" data-testid="board-late-count">
            <span className="dot" aria-hidden="true" />
            {totals.late_count}
          </dd>
        </div>
      </dl>
      <div className="summary-band__split">
        <div className="ribbon" role="img" aria-label={`Open value by stage: ${summary}`}>
          {byStage
            .filter((s) => s.value > 0)
            .map((s) => (
              <span
                key={s.info.key}
                style={{ flexGrow: s.value, background: s.info.colors.solid }}
              />
            ))}
        </div>
        <ul className="summary-band__keys" aria-hidden="true">
          {byStage.map((s) => (
            <li key={s.info.key}>
              <span className="dot" style={{ background: s.info.colors.solid }} />
              {s.info.label}
              <b className="num">{formatMoneyShort(s.value)}</b>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
