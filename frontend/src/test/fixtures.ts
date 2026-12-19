import type {
  Activity,
  Contact,
  ContactDetail,
  Dashboard,
  Deal,
  Organization,
  OrganizationDetail,
  Pipeline,
  Stage,
} from '../crm/types';

/** Records shaped as the API sends them. Each takes the fields a test cares about. */

const stamps = {
  created_at: '2026-11-01T09:00:00Z',
  updated_at: '2026-11-01T09:00:00Z',
  created_by_name: 'Alex Tester',
  updated_by_name: null,
};

export function anOrganization(fields: Partial<Organization> = {}): Organization {
  return {
    id: 1,
    name: 'Harbour Logistics',
    website: 'harbour.example',
    industry: 'Logistics',
    notes: null,
    contact_count: 1,
    open_deal_count: 1,
    open_value_cents: 2_400_000,
    ...stamps,
    ...fields,
  };
}

export function aContact(fields: Partial<Contact> = {}): Contact {
  return {
    id: 10,
    name: 'Maria Lopez',
    email: 'maria@harbour.example',
    phone: '555 0100',
    job_title: 'Head of procurement',
    notes: null,
    organization_id: 1,
    organization_name: 'Harbour Logistics',
    status: 'qualified',
    ...stamps,
    ...fields,
  };
}

export function aDeal(fields: Partial<Deal> = {}): Deal {
  const stage: Stage = fields.stage ?? 'proposal';
  return {
    id: 100,
    name: 'Fleet tracking',
    organization_id: 1,
    organization_name: 'Harbour Logistics',
    contact_id: 10,
    contact_name: 'Maria Lopez',
    stage,
    value_cents: 2_400_000,
    probability: 50,
    expected_revenue_cents: 1_200_000,
    close_date: '2027-01-15',
    lost_reason: null,
    notes: null,
    position: 0,
    furthest_stage: stage,
    is_late: false,
    ...stamps,
    ...fields,
  };
}

export function anActivity(fields: Partial<Activity> = {}): Activity {
  return {
    id: 1000,
    kind: 'call',
    contact_id: 10,
    contact_name: 'Maria Lopez',
    deal_id: null,
    deal_name: null,
    organization_name: 'Harbour Logistics',
    description: 'Talked through the rollout',
    occurred_at: '2026-12-10T15:30:00Z',
    follow_up_date: null,
    follow_up_done: false,
    follow_up_state: null,
    from_value: null,
    to_value: null,
    is_system: false,
    ...stamps,
    ...fields,
  };
}

export function anOrganizationDetail(fields: Partial<OrganizationDetail> = {}): OrganizationDetail {
  return {
    ...anOrganization(),
    expected_revenue_cents: 1_200_000,
    contacts: [aContact()],
    deals: [aDeal()],
    ...fields,
  };
}

export function aContactDetail(fields: Partial<ContactDetail> = {}): ContactDetail {
  return { ...aContact(), deals: [aDeal()], ...fields };
}

const BOARD_STAGES: Stage[] = ['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost'];

/** A pipeline with the given deals in their stages' columns, in the order given. */
export function aPipeline(deals: Deal[]): Pipeline {
  const columns = BOARD_STAGES.map((stage) => {
    const inStage = deals.filter((d) => d.stage === stage);
    return {
      stage,
      deals: inStage,
      count: inStage.length,
      value_cents: inStage.reduce((sum, d) => sum + d.value_cents, 0),
      expected_revenue_cents: inStage.reduce((sum, d) => sum + d.expected_revenue_cents, 0),
    };
  });
  const open = deals.filter((d) => d.stage !== 'won' && d.stage !== 'lost');
  return {
    columns,
    totals: {
      open_count: open.length,
      open_value_cents: open.reduce((sum, d) => sum + d.value_cents, 0),
      expected_revenue_cents: open.reduce((sum, d) => sum + d.expected_revenue_cents, 0),
      late_count: open.filter((d) => d.is_late).length,
    },
    closed_since: '2026-09-17',
  };
}

export function aDashboard(fields: Partial<Dashboard> = {}): Dashboard {
  const months = Array.from({ length: 12 }, (_, i) => ({
    month: `${i < 1 ? 2025 : 2026}-${String(((i + 11) % 12) + 1).padStart(2, '0')}-01`,
    won_count: i % 3,
    won_value_cents: (i % 3) * 4_000_000,
    lost_count: i % 2,
  }));
  return {
    today: '2026-12-16',
    open: { count: 12, value_cents: 48_000_000, expected_revenue_cents: 21_000_000, late_count: 2 },
    won_this_month: { count: 2, value_cents: 9_000_000 },
    win_rate: { won: 6, closed: 10, percent: 60 },
    months,
    by_stage: (['new', 'qualified', 'proposal', 'negotiation'] as const).map((stage, i) => ({
      stage,
      count: 4 - i,
      value_cents: (4 - i) * 3_000_000,
      expected_revenue_cents: (4 - i) * 1_000_000,
    })),
    funnel: (['new', 'qualified', 'proposal', 'negotiation', 'won'] as const).map((stage, i) => ({
      stage,
      count: 20 - i * 4,
      value_cents: (20 - i * 4) * 2_000_000,
    })),
    follow_ups: [],
    recent: [],
    ...fields,
  };
}
