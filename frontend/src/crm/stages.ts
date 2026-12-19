import type { Stage, Status } from './types';

export type RoleColors = {
  /** The solid color, for dots, chart marks and large figures. */
  solid: string;
  /** The badge background. */
  tint: string;
  /** The badge text, readable on the tint, on white and on the page. */
  ink: string;
};

export type StageInfo = {
  key: Stage;
  label: string;
  probability: number;
  open: boolean;
  colors: RoleColors;
};

const colors = (name: string): RoleColors => ({
  solid: `var(--stage-${name})`,
  tint: `var(--stage-${name}-tint)`,
  ink: `var(--stage-${name}-ink)`,
});

export const STAGES: StageInfo[] = [
  { key: 'new', label: 'New', probability: 10, open: true, colors: colors('new') },
  {
    key: 'qualified',
    label: 'Qualified',
    probability: 25,
    open: true,
    colors: colors('qualified'),
  },
  { key: 'proposal', label: 'Proposal', probability: 50, open: true, colors: colors('proposal') },
  {
    key: 'negotiation',
    label: 'Negotiation',
    probability: 75,
    open: true,
    colors: colors('negotiation'),
  },
  { key: 'won', label: 'Won', probability: 100, open: false, colors: colors('won') },
  { key: 'lost', label: 'Lost', probability: 0, open: false, colors: colors('lost') },
];

export const OPEN_STAGES = STAGES.filter((s) => s.open);
export const FUNNEL_STAGES = STAGES.filter((s) => s.key !== 'lost');

const byKey = Object.fromEntries(STAGES.map((s) => [s.key, s])) as Record<Stage, StageInfo>;

export function stageInfo(stage: Stage): StageInfo {
  return byKey[stage];
}

export function stageLabel(stage: Stage): string {
  return byKey[stage].label;
}

export function isOpenStage(stage: Stage): boolean {
  return byKey[stage].open;
}

export function usualProbability(stage: Stage): number {
  return byKey[stage].probability;
}

export type StatusInfo = { key: Status; label: string; plural: string; colors: RoleColors };

// Lead takes Proposal's colors, Qualified takes Qualified's and Customer takes New's (docs/specs/look-and-feel.md).
export const STATUSES: StatusInfo[] = [
  { key: 'lead', label: 'Lead', plural: 'Leads', colors: colors('proposal') },
  { key: 'qualified', label: 'Qualified', plural: 'Qualified', colors: colors('qualified') },
  { key: 'customer', label: 'Customer', plural: 'Customers', colors: colors('new') },
];

const statusByKey = Object.fromEntries(STATUSES.map((s) => [s.key, s])) as Record<
  Status,
  StatusInfo
>;

export function statusInfo(status: Status): StatusInfo {
  return statusByKey[status];
}

export const KIND_LABELS: Record<string, string> = {
  note: 'Note',
  call: 'Call',
  email: 'Email',
  meeting: 'Meeting',
  stage_change: 'Stage change',
  status_change: 'Status change',
};
