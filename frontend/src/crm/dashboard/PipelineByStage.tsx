import { Link } from 'react-router';
import { Panel } from '../../components/Panel';
import { formatMoney } from '../../lib/format';
import { stageInfo } from '../stages';
import type { Dashboard } from '../types';

/** One bar split into the four open stages by their share of the open value, with a table under it. */
export function PipelineByStage({ data }: { data: Dashboard }) {
  const total = data.open.value_cents;
  const summary = data.by_stage
    .map((s) => `${stageInfo(s.stage).label} ${formatMoney(s.value_cents)}`)
    .join(', ');
  return (
    <Panel title="Open pipeline by stage" subtitle="Share of the open value">
      <div
        className="ribbon ribbon--tall"
        role="img"
        aria-label={`Open value by stage: ${summary}`}
      >
        {data.by_stage
          .filter((s) => s.value_cents > 0)
          .map((s) => (
            <span
              key={s.stage}
              style={{ flexGrow: s.value_cents, background: stageInfo(s.stage).colors.solid }}
              title={`${stageInfo(s.stage).label}: ${formatMoney(s.value_cents)}`}
            />
          ))}
        {total === 0 && <span className="ribbon__empty" />}
      </div>
      <table className="stage-table">
        <thead>
          <tr>
            <th scope="col">
              <span className="visually-hidden">Stage</span>
            </th>
            <th scope="col">Value</th>
            <th scope="col">Expected</th>
          </tr>
        </thead>
        <tbody>
          {data.by_stage.map((s) => {
            const info = stageInfo(s.stage);
            return (
              <tr key={s.stage}>
                <th scope="row">
                  <Link to="/pipeline" className="stage-table__name">
                    <span
                      className="dot"
                      style={{ background: info.colors.solid }}
                      aria-hidden="true"
                    />
                    {info.label}
                    <small className="num" aria-label={`${s.count} deals`}>
                      {s.count}
                    </small>
                  </Link>
                </th>
                <td className="num">{formatMoney(s.value_cents)}</td>
                <td className="num stage-table__expected">
                  {formatMoney(s.expected_revenue_cents)}
                </td>
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">
              Total <small className="num">{data.open.count}</small>
            </th>
            <td className="num">{formatMoney(total)}</td>
            <td className="num">{formatMoney(data.open.expected_revenue_cents)}</td>
          </tr>
        </tfoot>
      </table>
    </Panel>
  );
}
