import { Panel } from '../../components/Panel';
import { formatCount, formatMoney, formatMoneyShort } from '../../lib/format';
import { stageInfo } from '../stages';
import type { Dashboard } from '../types';

/** How much value reached each stage, for deals created in the last 12 months. */
export function SalesFunnel({ data }: { data: Dashboard }) {
  const top = data.funnel[0]?.value_cents ?? 0;
  return (
    <Panel title="Sales funnel" subtitle="Deals created in the last 12 months">
      <dl className="funnel">
        {data.funnel.map((step) => {
          const info = stageInfo(step.stage);
          const share = top > 0 ? Math.round((100 * step.value_cents) / top) : 0;
          return (
            <div key={step.stage} className="funnel__step">
              <dt>
                {info.label}
                <small>{formatCount(step.count, 'deal')}</small>
              </dt>
              <dd className="funnel__bar">
                <i
                  style={{
                    width: `${top > 0 ? Math.max(1.5, (72 * step.value_cents) / top) : 0}%`,
                    background: info.colors.solid,
                  }}
                  aria-hidden="true"
                />
                <span className="num" title={formatMoney(step.value_cents)}>
                  {formatMoneyShort(step.value_cents)}
                  <em>{share}%</em>
                  <span className="visually-hidden">
                    {' '}
                    of the value that started at New, {formatMoney(step.value_cents)}
                  </span>
                </span>
              </dd>
            </div>
          );
        })}
      </dl>
    </Panel>
  );
}
