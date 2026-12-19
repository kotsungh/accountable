import { format, parseISO } from 'date-fns';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Panel } from '../../components/Panel';
import { useTheme } from '../../lib/theme';
import { token } from '../../lib/tokens';
import type { Dashboard } from '../types';

type Point = { label: string; month: string; won: number; lost: number };

function WonLostTooltip({ active, payload }: { active?: boolean; payload?: { payload: Point }[] }) {
  if (!active || !payload?.length) return null;
  const point = payload[0].payload;
  return (
    <div className="chart-tooltip chart-tooltip--light">
      <p className="chart-tooltip__title">{point.month}</p>
      <p>
        <span className="dot" style={{ background: 'var(--series-won)' }} /> Won{' '}
        <b className="num">{point.won}</b>
      </p>
      <p>
        <span className="dot" style={{ background: 'var(--series-lost)' }} /> Lost{' '}
        <b className="num">{point.lost}</b>
      </p>
    </div>
  );
}

/** Deals won and lost by month, side by side. */
export function WonLostChart({ data }: { data: Dashboard }) {
  const points: Point[] = data.months.map((m) => ({
    label: format(parseISO(m.month), 'MMM'),
    month: format(parseISO(m.month), 'MMMM yyyy'),
    won: m.won_count,
    lost: m.lost_count,
  }));
  const won = points.reduce((s, p) => s + p.won, 0);
  const lost = points.reduce((s, p) => s + p.lost, 0);
  // Recharts takes colors as values, so read them again when the mode changes.
  useTheme();
  const muted = token('--ink-muted');
  // The axis ends at the busiest month, as in the mockup, with a tick for each count when there
  // are few. Larger counts get Recharts' own whole-number ticks.
  const top = Math.max(1, ...points.map((p) => Math.max(p.won, p.lost)));
  const ticks = top <= 5 ? Array.from({ length: top + 1 }, (_, i) => i) : undefined;
  return (
    <Panel title="Deals won and lost" subtitle="Last 12 months, by month">
      <ul className="legend" aria-hidden="true">
        <li>
          <span className="swatch" style={{ background: 'var(--series-won)' }} />
          Won
        </li>
        <li>
          <span className="swatch" style={{ background: 'var(--series-lost)' }} />
          Lost
        </li>
      </ul>
      <figure aria-label="Deals won and lost by month" aria-describedby="won-lost-summary">
        <p id="won-lost-summary" className="visually-hidden">
          Deals won and lost, last 12 months: {won} won and {lost} lost.{' '}
          {points.map((p) => `${p.month}: ${p.won} won, ${p.lost} lost.`).join(' ')}
        </p>
        <ResponsiveContainer width="100%" height={214}>
          <BarChart
            data={points}
            barGap={2}
            barCategoryGap="16%"
            margin={{ top: 8, right: 0, bottom: 0, left: -24 }}
            accessibilityLayer
          >
            <CartesianGrid vertical={false} stroke={token('--chart-grid')} />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              interval={0}
              tick={{ fill: muted, fontSize: 10.5, fontFamily: 'JetBrains Mono' }}
            />
            <YAxis
              allowDecimals={false}
              domain={ticks ? [0, top] : [0, 'auto']}
              ticks={ticks}
              tickLine={false}
              axisLine={false}
              tick={{ fill: muted, fontSize: 11, fontFamily: 'JetBrains Mono' }}
            />
            <Tooltip content={<WonLostTooltip />} cursor={{ fill: token('--panel-hover') }} />
            <Bar
              dataKey="won"
              name="Won"
              fill={token('--series-won')}
              radius={[4, 4, 0, 0]}
              maxBarSize={9}
              isAnimationActive={false}
            />
            <Bar
              dataKey="lost"
              name="Lost"
              fill={token('--series-lost')}
              radius={[4, 4, 0, 0]}
              maxBarSize={9}
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </figure>
    </Panel>
  );
}
