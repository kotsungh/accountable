import { format, parseISO } from 'date-fns';
import {
  Area,
  AreaChart,
  CartesianGrid,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatCount, formatMoney, formatMoneyShort } from '../../lib/format';
import { useTheme } from '../../lib/theme';
import { token } from '../../lib/tokens';
import type { Dashboard } from '../types';

type Point = {
  label: string;
  month: string;
  value: number;
  count: number;
  isPeak: boolean;
  isLast: boolean;
};

function RevenueTooltip({ active, payload }: { active?: boolean; payload?: { payload: Point }[] }) {
  if (!active || !payload?.length) return null;
  const point = payload[0].payload;
  return (
    <div className="chart-tooltip">
      <p className="chart-tooltip__title">{point.month}</p>
      <p className="num">{formatMoney(point.value)}</p>
      <p>{formatCount(point.count, 'deal')} won</p>
    </div>
  );
}

/** The Midnight panel: the four headline figures and the revenue won, month by month. */
export function HeadlinePanel({ data }: { data: Dashboard }) {
  const values = data.months.map((m) => m.won_value_cents);
  const peak = Math.max(...values);
  const total = values.reduce((sum, v) => sum + v, 0);
  const points: Point[] = data.months.map((m, i) => ({
    label: format(parseISO(m.month), 'MMM'),
    month: format(parseISO(m.month), 'MMMM yyyy'),
    value: m.won_value_cents,
    count: m.won_count,
    isPeak: peak > 0 && m.won_value_cents === peak && values.indexOf(peak) === i,
    isLast: i === data.months.length - 1,
  }));
  const peakPoint = points.find((p) => p.isPeak);
  const summary = peakPoint
    ? `Revenue won, last 12 months: ${formatMoney(total)} in all, highest in ${peakPoint.month}, ${formatMoney(peakPoint.value)}.`
    : 'Revenue won, last 12 months: no deals won.';
  const thisMonth = format(parseISO(data.today), 'MMMM');
  const winRate = data.win_rate;

  // Recharts takes colors as values, so read them again when the mode changes.
  useTheme();
  const line = token('--inverse-line');
  const note = token('--inverse-note');
  const grid = token('--inverse-grid');
  const ink = token('--inverse-ink');

  return (
    <section className="headline" aria-label="Headline figures">
      <dl className="headline__figures">
        <div>
          <dt>Open pipeline</dt>
          <dd className="num headline__figure" data-testid="figure-open">
            {formatMoney(data.open.value_cents)}
          </dd>
          <dd className="headline__note">
            {formatCount(data.open.count, 'open deal')}, {data.open.late_count} running late
          </dd>
        </div>
        <div>
          <dt>Expected revenue</dt>
          <dd className="num headline__figure" data-testid="figure-expected">
            {formatMoney(data.open.expected_revenue_cents)}
          </dd>
          <dd className="headline__note">Value times probability of close</dd>
        </div>
        <div>
          <dt>Won this month</dt>
          <dd className="num headline__figure" data-testid="figure-won">
            {formatMoney(data.won_this_month.value_cents)}
          </dd>
          <dd className="headline__note">
            {formatCount(data.won_this_month.count, 'deal')} in {thisMonth}
          </dd>
        </div>
        <div>
          <dt>Win rate</dt>
          <dd className="num headline__figure" data-testid="figure-win-rate">
            {winRate.percent === null ? 'None yet' : `${winRate.percent}%`}
          </dd>
          <dd className="headline__note">
            {winRate.won} won of {winRate.closed} closed, last 12 months
          </dd>
        </div>
      </dl>
      <div className="headline__chart-head">
        <div>
          <h2 id="revenue-heading">Revenue won</h2>
          <p className="headline__note">Last 12 months, by month</p>
        </div>
        <p className="num headline__total">{formatMoney(total)} in 12 months</p>
      </div>
      <figure
        className="headline__chart"
        aria-labelledby="revenue-heading"
        aria-describedby="revenue-summary"
      >
        <p id="revenue-summary" className="visually-hidden">
          {summary}
        </p>
        <ResponsiveContainer width="100%" height={240}>
          <AreaChart
            data={points}
            margin={{ top: 28, right: 20, bottom: 0, left: 0 }}
            accessibilityLayer
          >
            <CartesianGrid vertical={false} stroke={grid} />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              tick={{ fill: note, fontSize: 11, fontFamily: 'JetBrains Mono' }}
              dy={8}
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              width={56}
              tick={{ fill: note, fontSize: 11, fontFamily: 'JetBrains Mono' }}
              tickFormatter={(value: number) => formatMoneyShort(value)}
              allowDecimals={false}
              tickCount={4}
            />
            <Tooltip
              content={<RevenueTooltip />}
              cursor={{ stroke: note, strokeDasharray: '3 3' }}
            />
            <Area
              type="linear"
              dataKey="value"
              name="Revenue won"
              stroke={line}
              strokeWidth={2}
              fill={line}
              fillOpacity={0.1}
              dot={{ r: 4, fill: line, stroke: token('--inverse'), strokeWidth: 2 }}
              activeDot={{ r: 6, fill: ink, stroke: line, strokeWidth: 2 }}
              isAnimationActive={false}
            >
              <LabelList
                dataKey="value"
                position="top"
                offset={12}
                content={(props) => {
                  const { x, y, index } = props as { x: number; y: number; index: number };
                  const point = points[index];
                  if (!point || !(point.isPeak || point.isLast) || point.value === 0) return null;
                  // The last month's label sits to the left of its point, clear of the line coming
                  // in: below it, or above it when the point is low and the label would hit the axis.
                  const low = point.value < peak * 0.3;
                  return (
                    <text
                      x={point.isLast ? x + 2 : x}
                      y={point.isLast ? (low ? y - 14 : y + 24) : y - 12}
                      textAnchor={point.isLast ? 'end' : 'middle'}
                      fill={ink}
                      fontSize={12}
                      fontWeight={600}
                      fontFamily="JetBrains Mono"
                    >
                      {formatMoney(point.value)}
                    </text>
                  );
                }}
              />
            </Area>
          </AreaChart>
        </ResponsiveContainer>
      </figure>
    </section>
  );
}
