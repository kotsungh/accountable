import type { PlainDate } from '../lib/format';

export type Stage = 'new' | 'qualified' | 'proposal' | 'negotiation' | 'won' | 'lost';
export type Status = 'lead' | 'qualified' | 'customer';
export type LoggedKind = 'note' | 'call' | 'email' | 'meeting';
export type ActivityKind = LoggedKind | 'stage_change' | 'status_change';
export type FollowUpState = 'done' | 'overdue' | 'upcoming' | 'later';

/** When a record was added and last changed, and by whom. A name is null for no one: the sample data. */
export type Stamped = {
  id: number;
  created_at: string;
  updated_at: string;
  created_by_name: string | null;
  updated_by_name: string | null;
};

export type Organization = Stamped & {
  name: string;
  website: string | null;
  industry: string | null;
  notes: string | null;
  contact_count: number;
  open_deal_count: number;
  open_value_cents: number;
};

export type Contact = Stamped & {
  name: string;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  notes: string | null;
  organization_id: number | null;
  organization_name: string | null;
  status: Status;
};

export type Deal = Stamped & {
  name: string;
  organization_id: number;
  organization_name: string;
  contact_id: number | null;
  contact_name: string | null;
  stage: Stage;
  value_cents: number;
  probability: number;
  expected_revenue_cents: number;
  close_date: PlainDate;
  lost_reason: string | null;
  notes: string | null;
  position: number;
  furthest_stage: Stage;
  is_late: boolean;
};

export type OrganizationDetail = Organization & {
  expected_revenue_cents: number;
  contacts: Contact[];
  deals: Deal[];
};

export type ContactDetail = Contact & { deals: Deal[] };

export type Activity = Stamped & {
  kind: ActivityKind;
  contact_id: number | null;
  contact_name: string | null;
  deal_id: number | null;
  deal_name: string | null;
  /** The deal's organization, or else the contact's. */
  organization_name: string | null;
  description: string;
  occurred_at: string;
  follow_up_date: PlainDate | null;
  follow_up_done: boolean;
  follow_up_state: FollowUpState | null;
  from_value: string | null;
  to_value: string | null;
  is_system: boolean;
};

export type DeleteImpact = {
  name: string;
  deal_count?: number | null;
  activity_count: number;
  contact_count?: number | null;
};

export type ColumnFigures = { count: number; value_cents: number; expected_revenue_cents: number };

export type PipelineColumn = ColumnFigures & { stage: Stage; deals: Deal[] };

export type PipelineTotals = {
  open_count: number;
  open_value_cents: number;
  expected_revenue_cents: number;
  late_count: number;
};

export type Pipeline = {
  columns: PipelineColumn[];
  totals: PipelineTotals;
  closed_since: PlainDate;
};

export type Dashboard = {
  today: PlainDate;
  open: { count: number; value_cents: number; expected_revenue_cents: number; late_count: number };
  won_this_month: { count: number; value_cents: number };
  win_rate: { won: number; closed: number; percent: number | null };
  months: { month: PlainDate; won_count: number; won_value_cents: number; lost_count: number }[];
  by_stage: (ColumnFigures & { stage: Stage })[];
  funnel: { stage: Stage; count: number; value_cents: number }[];
  follow_ups: Activity[];
  recent: Activity[];
};
