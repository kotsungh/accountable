import {
  boardTotals,
  columnFigures,
  expectedRevenueCents,
  followUpState,
  isLate,
  moveOnBoard,
} from './rules';
import type { Deal, Pipeline, Stage } from './types';

const today = '2026-12-16';

let nextId = 1;
function deal(stage: Stage, value_cents: number, extra: Partial<Deal> = {}): Deal {
  const probability =
    extra.probability ??
    { new: 10, qualified: 25, proposal: 50, negotiation: 75, won: 100, lost: 0 }[stage];
  return {
    id: nextId++,
    name: `Deal ${nextId}`,
    organization_id: 1,
    organization_name: 'Harbour Logistics',
    contact_id: null,
    contact_name: null,
    stage,
    value_cents,
    probability,
    expected_revenue_cents: expectedRevenueCents(value_cents, probability),
    close_date: '2027-01-31',
    lost_reason: null,
    notes: null,
    position: 0,
    furthest_stage: stage,
    is_late: false,
    created_at: '',
    updated_at: '',
    created_by_name: null,
    updated_by_name: null,
    ...extra,
  };
}

function board(byStage: Partial<Record<Stage, Deal[]>>): Pipeline {
  const stages: Stage[] = ['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost'];
  const columns = stages.map((stage) => {
    const deals = (byStage[stage] ?? []).map((d, position) => ({ ...d, position }));
    return { stage, deals, ...columnFigures(deals) };
  });
  return { columns, totals: boardTotals(columns), closed_since: '2026-09-17' };
}

const names = (b: Pipeline, stage: Stage) =>
  b.columns.find((c) => c.stage === stage)!.deals.map((d) => d.id);
const column = (b: Pipeline, stage: Stage) => b.columns.find((c) => c.stage === stage)!;

describe('late deals', () => {
  it('are open deals with a close date before today', () => {
    expect(isLate({ stage: 'proposal', close_date: '2026-12-15' }, today)).toBe(true);
    expect(isLate({ stage: 'proposal', close_date: '2026-12-16' }, today)).toBe(false);
    expect(isLate({ stage: 'won', close_date: '2026-01-01' }, today)).toBe(false);
    expect(isLate({ stage: 'lost', close_date: '2026-01-01' }, today)).toBe(false);
  });
});

describe('follow-ups', () => {
  it('are overdue before today', () => {
    expect(followUpState('2026-12-15', false, today)).toBe('overdue');
  });
  it('are upcoming from today through today plus 7', () => {
    expect(followUpState('2026-12-16', false, today)).toBe('upcoming');
    expect(followUpState('2026-12-23', false, today)).toBe('upcoming');
  });
  it('are later after that', () => {
    expect(followUpState('2026-12-24', false, today)).toBe('later');
  });
  it('are never shown as due once done, and absent with no date', () => {
    expect(followUpState('2026-12-01', true, today)).toBe('done');
    expect(followUpState('2026-12-18', true, today)).toBe('done');
    expect(followUpState(null, false, today)).toBeNull();
  });
});

describe('expected revenue', () => {
  it('is value times probability, in cents', () => {
    expect(expectedRevenueCents(4_800_000, 50)).toBe(2_400_000);
    expect(expectedRevenueCents(1_850_000, 10)).toBe(185_000);
    expect(expectedRevenueCents(1_850_000, 0)).toBe(0);
    expect(expectedRevenueCents(101, 50)).toBe(51);
  });
});

describe('the board after a move', () => {
  const a = deal('new', 1_000_000);
  const b = deal('new', 2_000_000);
  const c = deal('proposal', 4_000_000);
  const d = deal('proposal', 6_000_000, { close_date: '2026-12-01', is_late: true });
  const start = board({ new: [a, b], proposal: [c, d] });

  it('moves a card to another column, with its new probability and every total', () => {
    const after = moveOnBoard(start, a.id, 'proposal', 1, today);
    expect(names(after, 'new')).toEqual([b.id]);
    expect(names(after, 'proposal')).toEqual([c.id, a.id, d.id]);
    expect(column(after, 'proposal').deals.map((x) => x.position)).toEqual([0, 1, 2]);
    expect(column(after, 'new').deals.map((x) => x.position)).toEqual([0]);
    const moved = column(after, 'proposal').deals[1];
    expect(moved.stage).toBe('proposal');
    expect(moved.probability).toBe(50);
    expect(moved.expected_revenue_cents).toBe(500_000);
    expect(column(after, 'new')).toMatchObject({
      count: 1,
      value_cents: 2_000_000,
      expected_revenue_cents: 200_000,
    });
    expect(column(after, 'proposal')).toMatchObject({
      count: 3,
      value_cents: 11_000_000,
      expected_revenue_cents: 5_500_000,
    });
    expect(after.totals).toEqual({
      open_count: 4,
      open_value_cents: 13_000_000,
      expected_revenue_cents: 5_700_000,
      late_count: 1,
    });
    expect(start.totals.expected_revenue_cents).toBe(5_300_000); // the board it came from is unchanged
  });

  it('reorders a column on a drop within it, leaving the totals', () => {
    const after = moveOnBoard(start, c.id, 'proposal', 1, today);
    expect(names(after, 'proposal')).toEqual([d.id, c.id]);
    expect(column(after, 'proposal').deals.map((x) => x.position)).toEqual([0, 1]);
    expect(after.totals).toEqual(start.totals);
    expect(column(after, 'proposal').deals[1].probability).toBe(50);
  });

  it('takes a drop into an empty column', () => {
    const after = moveOnBoard(start, b.id, 'negotiation', 5, today);
    expect(names(after, 'negotiation')).toEqual([b.id]);
    expect(column(after, 'negotiation')).toMatchObject({
      count: 1,
      value_cents: 2_000_000,
      expected_revenue_cents: 1_500_000,
    });
  });

  it('closes a won deal today, leaves the open totals, and clears late', () => {
    const after = moveOnBoard(start, d.id, 'won', 0, today);
    const won = column(after, 'won').deals[0];
    expect(won).toMatchObject({
      stage: 'won',
      probability: 100,
      close_date: today,
      is_late: false,
    });
    expect(after.totals).toEqual({
      open_count: 3,
      open_value_cents: 7_000_000,
      expected_revenue_cents: 2_300_000,
      late_count: 0,
    });
    expect(column(after, 'won')).toMatchObject({ count: 1, value_cents: 6_000_000 });
  });

  it('clears the lost reason on leaving Lost', () => {
    const lost = deal('lost', 500_000, { lost_reason: 'Budget cut', close_date: '2026-11-01' });
    const after = moveOnBoard(board({ lost: [lost] }), lost.id, 'qualified', 0, today);
    expect(column(after, 'qualified').deals[0]).toMatchObject({
      lost_reason: null,
      probability: 25,
      close_date: '2026-11-01',
    });
  });
});
