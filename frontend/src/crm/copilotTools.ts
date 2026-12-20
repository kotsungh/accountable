/**
 * The CRM's tools for the Copilot. Each calls the same API as the pages, and filters its answer
 * in the browser, as the tables do. Lookups return at most 50 records, with how many match in
 * all. Changes only propose: they word the change from the record's current values, and make it
 * once the person confirms.
 */
import { apiRequest } from '../api/client';
import type { Change, LinePart, Lookup, Tool, ToolArguments } from '../copilot/tools';
import {
  centsToDollars,
  formatCount,
  formatDate,
  formatDateRange,
  formatMoney,
} from '../lib/format';
import type { SearchResults } from '../search/api';
import { KIND_LABELS, stageLabel, statusInfo } from './stages';
import type {
  Activity,
  Contact,
  ContactDetail,
  Dashboard,
  Deal,
  LoggedKind,
  Organization,
  OrganizationDetail,
  Pipeline,
  Stage,
  Status,
} from './types';

export const MOST_RECORDS = 50;
/** Each pipeline column shows the model its first few deals, so the board stays under 50. */
const DEALS_PER_COLUMN = 8;

const STAGE_KEYS: Stage[] = ['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost'];
const STATUS_KEYS: Status[] = ['lead', 'qualified', 'customer'];
const LOGGED_KINDS: LoggedKind[] = ['note', 'call', 'email', 'meeting'];

// Reading the model's arguments -----------------------------------------------------------------

/** Text, trimmed, or undefined when it's left out or empty. */
export function textArg(args: ToolArguments, key: string): string | undefined {
  const value = args[key];
  if (value === undefined || value === null) return undefined;
  return String(value).trim() || undefined;
}

function idArg(args: ToolArguments, key: string, what: string): number {
  const value = Number(args[key]);
  if (args[key] === undefined || args[key] === null || !Number.isInteger(value)) {
    throw new Error(`Give the ${what}'s id as a number`);
  }
  return value;
}

function wholeArg(args: ToolArguments, key: string, what: string): number | undefined {
  if (args[key] === undefined || args[key] === null || args[key] === '') return undefined;
  const value = Number(args[key]);
  if (!Number.isInteger(value)) throw new Error(`Give the ${what} as a whole number`);
  return value;
}

function choiceArg<T extends string>(
  args: ToolArguments,
  key: string,
  choices: T[],
): T | undefined {
  const value = textArg(args, key)?.toLowerCase();
  if (value === undefined) return undefined;
  if (!choices.includes(value as T))
    throw new Error(`Choose the ${key} from: ${choices.join(', ')}`);
  return value as T;
}

function requiredChoice<T extends string>(args: ToolArguments, key: string, choices: T[]): T {
  const value = choiceArg(args, key, choices);
  if (value === undefined) throw new Error(`Choose the ${key} from: ${choices.join(', ')}`);
  return value;
}

function dateArg(args: ToolArguments, key: string, what: string): string | undefined {
  const value = textArg(args, key);
  if (value === undefined) return undefined;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error(`Give the ${what} as YYYY-MM-DD`);
  return value;
}

function contains(value: string | null, part: string | undefined): boolean {
  return part === undefined || (value ?? '').toLowerCase().includes(part.toLowerCase());
}

// What the model is given -----------------------------------------------------------------------

const organizationRecord = (o: Organization) => ({
  id: o.id,
  name: o.name,
  industry: o.industry,
  website: o.website,
  notes: o.notes,
  contacts: o.contact_count,
  open_deals: o.open_deal_count,
  open_value: centsToDollars(o.open_value_cents),
});

const contactRecord = (c: Contact) => ({
  id: c.id,
  name: c.name,
  organization: c.organization_name,
  organization_id: c.organization_id,
  status: c.status,
  job_title: c.job_title,
  email: c.email,
  phone: c.phone,
  notes: c.notes,
});

const dealRecord = (d: Deal) => ({
  id: d.id,
  name: d.name,
  organization: d.organization_name,
  organization_id: d.organization_id,
  main_contact: d.contact_name,
  contact_id: d.contact_id,
  stage: d.stage,
  value: centsToDollars(d.value_cents),
  probability: d.probability,
  expected_revenue: centsToDollars(d.expected_revenue_cents),
  close_date: d.close_date,
  is_late: d.is_late,
  lost_reason: d.lost_reason,
  notes: d.notes,
});

const activityRecord = (a: Activity) => ({
  id: a.id,
  kind: a.kind,
  description: a.description,
  occurred_at: a.occurred_at,
  follow_up_date: a.follow_up_date,
  follow_up_done: a.follow_up_done,
  deal: a.deal_name,
  deal_id: a.deal_id,
  contact: a.contact_name,
  contact_id: a.contact_id,
  organization: a.organization_name,
  added_by: a.created_by_name ?? 'Sample data',
  from: a.from_value,
  to: a.to_value,
});

/** At most `most` records, with how many there are in all. */
function capped<Row, Shown>(rows: Row[], show: (row: Row) => Shown, most = MOST_RECORDS) {
  return { total: rows.length, records: rows.slice(0, most).map(show) };
}

// Lookups ---------------------------------------------------------------------------------------

function lookup(
  name: string,
  failure: string,
  running: Lookup['running'],
  run: Lookup['run'],
): Lookup {
  return { kind: 'lookup', name, failure, running, run };
}

const search = lookup(
  'search',
  'search',
  (args) => `Searching for “${textArg(args, 'text') ?? ''}”…`,
  async (args) => {
    const text = textArg(args, 'text') ?? '';
    if (text.length < 2) throw new Error('Give at least 2 characters to search for');
    const result = await apiRequest<SearchResults>(`/search?q=${encodeURIComponent(text)}`);
    const total = result.organizations.total + result.contacts.total + result.deals.total;
    return { result, done: `Found ${formatCount(total, 'match', 'matches')} for “${text}”` };
  },
);

function organizationWords(args: ToolArguments): string {
  const name = textArg(args, 'name');
  const industry = textArg(args, 'industry');
  return (name ? ` named like “${name}”` : '') + (industry ? ` in ${industry}` : '');
}

const findOrganizations = lookup(
  'find_organizations',
  'find organizations',
  (args) => `Finding organizations${organizationWords(args)}…`,
  async (args) => {
    const rows = (await apiRequest<Organization[]>('/organizations')).filter(
      (o) =>
        contains(o.name, textArg(args, 'name')) && contains(o.industry, textArg(args, 'industry')),
    );
    const done = `Found ${formatCount(rows.length, 'organization')}${organizationWords(args)}`;
    return { result: capped(rows, organizationRecord), done };
  },
);

function contactWords(args: ToolArguments): string {
  const name = textArg(args, 'name');
  const organization = textArg(args, 'organization');
  const status = choiceArg(args, 'status', STATUS_KEYS);
  return (
    (name ? ` named like “${name}”` : '') +
    (organization ? ` at “${organization}”` : '') +
    (status ? ` with the status ${statusInfo(status).label}` : '')
  );
}

const findContacts = lookup(
  'find_contacts',
  'find contacts',
  (args) => `Finding contacts${contactWords(args)}…`,
  async (args) => {
    const status = choiceArg(args, 'status', STATUS_KEYS);
    const rows = (await apiRequest<Contact[]>('/contacts')).filter(
      (c) =>
        contains(c.name, textArg(args, 'name')) &&
        contains(c.organization_name, textArg(args, 'organization')) &&
        (status === undefined || c.status === status),
    );
    const done = `Found ${formatCount(rows.length, 'contact')}${contactWords(args)}`;
    return { result: capped(rows, contactRecord), done };
  },
);

type DealFilters = {
  name?: string;
  stage?: Stage;
  organization?: string;
  contact?: string;
  closeFrom?: string;
  closeTo?: string;
  valueFrom?: number;
  valueTo?: number;
  late?: boolean;
};

function dealFilters(args: ToolArguments): DealFilters {
  return {
    name: textArg(args, 'name'),
    stage: choiceArg(args, 'stage', STAGE_KEYS),
    organization: textArg(args, 'organization'),
    contact: textArg(args, 'contact'),
    closeFrom: dateArg(args, 'close_from', 'earliest close date'),
    closeTo: dateArg(args, 'close_to', 'latest close date'),
    valueFrom: wholeArg(args, 'value_from', 'lowest value'),
    valueTo: wholeArg(args, 'value_to', 'highest value'),
    late: typeof args.late === 'boolean' ? args.late : undefined,
  };
}

function closingWords({ closeFrom, closeTo }: DealFilters): string {
  if (closeFrom && closeTo) return ` closing ${formatDateRange(closeFrom, closeTo)}`;
  if (closeFrom) return ` closing from ${formatDate(closeFrom)}`;
  if (closeTo) return ` closing by ${formatDate(closeTo)}`;
  return '';
}

function worthWords({ valueFrom, valueTo }: DealFilters): string {
  const dollars = (value: number) => formatMoney(value * 100);
  if (valueFrom !== undefined && valueTo !== undefined)
    return ` worth ${dollars(valueFrom)} to ${dollars(valueTo)}`;
  if (valueFrom !== undefined) return ` worth at least ${dollars(valueFrom)}`;
  if (valueTo !== undefined) return ` worth at most ${dollars(valueTo)}`;
  return '';
}

function dealWords(filters: DealFilters): string {
  return (
    (filters.name ? ` named like “${filters.name}”` : '') +
    (filters.stage ? ` in ${stageLabel(filters.stage)}` : '') +
    (filters.organization ? ` at “${filters.organization}”` : '') +
    (filters.contact ? ` with “${filters.contact}”` : '') +
    closingWords(filters) +
    worthWords(filters) +
    (filters.late === true ? ' running late' : '') +
    (filters.late === false ? ' on time' : '')
  );
}

function inRange(value: number | string, from?: number | string, to?: number | string): boolean {
  return (from === undefined || value >= from) && (to === undefined || value <= to);
}

function matchesDeal(deal: Deal, f: DealFilters): boolean {
  return (
    contains(deal.name, f.name) &&
    (f.stage === undefined || deal.stage === f.stage) &&
    contains(deal.organization_name, f.organization) &&
    contains(deal.contact_name, f.contact) &&
    inRange(deal.close_date, f.closeFrom, f.closeTo) &&
    inRange(centsToDollars(deal.value_cents), f.valueFrom, f.valueTo) &&
    (f.late === undefined || deal.is_late === f.late)
  );
}

const findDeals = lookup(
  'find_deals',
  'find deals',
  (args) => `Finding deals${dealWords(dealFilters(args))}…`,
  async (args) => {
    const filters = dealFilters(args);
    const rows = (await apiRequest<Deal[]>('/deals')).filter((deal) => matchesDeal(deal, filters));
    const done = `Found ${formatCount(rows.length, 'deal')}${dealWords(filters)}`;
    return { result: capped(rows, dealRecord), done };
  },
);

const openOrganization = lookup(
  'open_organization',
  'open the organization',
  () => 'Opening an organization…',
  async (args) => {
    const o = await apiRequest<OrganizationDetail>(
      `/organizations/${idArg(args, 'id', 'organization')}`,
    );
    const result = {
      organization: organizationRecord(o),
      contacts: capped(o.contacts, contactRecord, 25),
      deals: capped(o.deals, dealRecord, 25),
    };
    return { result, done: `Opened ${o.name}` };
  },
);

const openContact = lookup(
  'open_contact',
  'open the contact',
  () => 'Opening a contact…',
  async (args) => {
    const id = idArg(args, 'id', 'contact');
    const [contact, timeline] = await Promise.all([
      apiRequest<ContactDetail>(`/contacts/${id}`),
      apiRequest<Activity[]>(`/contacts/${id}/timeline`),
    ]);
    const result = {
      contact: contactRecord(contact),
      deals: capped(contact.deals, dealRecord, 10),
      timeline: capped(timeline, activityRecord, 40),
    };
    return { result, done: `Opened ${contact.name}` };
  },
);

const openDeal = lookup(
  'open_deal',
  'open the deal',
  () => 'Opening a deal…',
  async (args) => {
    const id = idArg(args, 'id', 'deal');
    const [deal, timeline] = await Promise.all([
      apiRequest<Deal>(`/deals/${id}`),
      apiRequest<Activity[]>(`/deals/${id}/timeline`),
    ]);
    const result = { deal: dealRecord(deal), timeline: capped(timeline, activityRecord, 49) };
    return { result, done: `Opened ${deal.name}` };
  },
);

const getPipeline = lookup(
  'get_pipeline',
  'read the pipeline',
  () => 'Reading the pipeline…',
  async () => {
    const board = await apiRequest<Pipeline>('/pipeline');
    const result = {
      open_deals: board.totals.open_count,
      open_value: centsToDollars(board.totals.open_value_cents),
      expected_revenue: centsToDollars(board.totals.expected_revenue_cents),
      late_deals: board.totals.late_count,
      won_and_lost_shown_since: board.closed_since,
      columns: board.columns.map((column) => ({
        stage: column.stage,
        count: column.count,
        value: centsToDollars(column.value_cents),
        expected_revenue: centsToDollars(column.expected_revenue_cents),
        first_deals: column.deals.slice(0, DEALS_PER_COLUMN).map(dealRecord),
      })),
    };
    return {
      result,
      done: `Read the pipeline: ${formatCount(board.totals.open_count, 'open deal')}`,
    };
  },
);

const getDashboard = lookup(
  'get_dashboard',
  'read the dashboard',
  () => 'Reading the dashboard…',
  async () => {
    const d = await apiRequest<Dashboard>('/dashboard');
    const result = {
      today: d.today,
      open: {
        ...d.open,
        value: centsToDollars(d.open.value_cents),
        expected_revenue: centsToDollars(d.open.expected_revenue_cents),
      },
      won_this_month: {
        count: d.won_this_month.count,
        value: centsToDollars(d.won_this_month.value_cents),
      },
      win_rate: d.win_rate,
      months: d.months.map((m) => ({
        month: m.month,
        won: m.won_count,
        won_value: centsToDollars(m.won_value_cents),
        lost: m.lost_count,
      })),
      follow_ups: capped(d.follow_ups, activityRecord, 25),
      recent_activity: capped(d.recent, activityRecord, 25),
    };
    return { result, done: 'Read the dashboard' };
  },
);

// Changes ---------------------------------------------------------------------------------------

type RecordPath = 'organizations' | 'contacts' | 'deals';

function link(path: RecordPath, record: { id: number; name: string }): LinePart {
  return { text: record.name, href: `/${path}/${record.id}` };
}

const getDeal = (id: number) => apiRequest<Deal>(`/deals/${id}`);
const getContact = (id: number) => apiRequest<ContactDetail>(`/contacts/${id}`);
const getOrganization = (id: number) => apiRequest<OrganizationDetail>(`/organizations/${id}`);

function change(name: string, failure: string, propose: Change['propose']): Change {
  return { kind: 'change', name, failure, propose };
}

const moveDeal = change('move_deal', 'move the deal', async (args) => {
  const deal = await getDeal(idArg(args, 'id', 'deal'));
  const stage = requiredChoice(args, 'stage', STAGE_KEYS);
  if (stage === deal.stage) throw new Error(`${deal.name} is already in ${stageLabel(stage)}`);
  const reason = stage === 'lost' ? (textArg(args, 'lost_reason') ?? null) : null;
  const line: LinePart[] = [
    'Move ',
    link('deals', deal),
    ` from ${stageLabel(deal.stage)} to ${stageLabel(stage)}${reason ? `. Reason: ${reason}` : ''}`,
  ];
  const make = () =>
    apiRequest(`/deals/${deal.id}/move`, {
      method: 'POST',
      body: { stage, index: null, lost_reason: reason },
    });
  return { line, make };
});

/** How one field is read from the model, shown in a line and sent to the API. */
type Field = {
  key: string;
  label: string;
  /** The API's field, when it isn't `key`. */
  apiKey?: string;
  read: (args: ToolArguments) => Promise<{ value: unknown; shown: string }>;
};

const NOTHING = 'nothing';

function textField(key: string, label = key.replace('_', ' '), quoted = false): Field {
  return {
    key,
    label,
    read: async (args) => {
      const value = textArg(args, key) ?? null;
      return { value, shown: value === null ? NOTHING : quoted ? `“${value}”` : value };
    },
  };
}

const showText = (value: string | null, quoted = false) =>
  value === null || value === '' ? NOTHING : quoted ? `“${value}”` : value;

const fields = {
  name: textField('name'),
  website: textField('website'),
  industry: textField('industry'),
  email: textField('email'),
  phone: textField('phone'),
  jobTitle: textField('job_title', 'job title'),
  notes: textField('notes', 'notes', true),
  lostReason: textField('lost_reason', 'lost reason', true),
  description: textField('description', 'description', true),
  organization: {
    key: 'organization_id',
    label: 'organization',
    read: async (args) => {
      if (args.organization_id === null) return { value: null, shown: NOTHING };
      const organization = await getOrganization(idArg(args, 'organization_id', 'organization'));
      return { value: organization.id, shown: organization.name };
    },
  } satisfies Field,
  contact: {
    key: 'contact_id',
    label: 'main contact',
    read: async (args) => {
      if (args.contact_id === null) return { value: null, shown: NOTHING };
      const contact = await getContact(idArg(args, 'contact_id', 'contact'));
      return { value: contact.id, shown: contact.name };
    },
  } satisfies Field,
  status: {
    key: 'status',
    label: 'status',
    read: async (args) => {
      const status = requiredChoice(args, 'status', STATUS_KEYS);
      return { value: status, shown: statusInfo(status).label };
    },
  } satisfies Field,
  stage: {
    key: 'stage',
    label: 'stage',
    read: async (args) => {
      const stage = requiredChoice(args, 'stage', STAGE_KEYS);
      return { value: stage, shown: stageLabel(stage) };
    },
  } satisfies Field,
  value: {
    key: 'value',
    label: 'value',
    apiKey: 'value_cents',
    read: async (args) => {
      const dollars = wholeArg(args, 'value', 'value') ?? 0;
      return { value: dollars * 100, shown: formatMoney(dollars * 100) };
    },
  } satisfies Field,
  probability: {
    key: 'probability',
    label: 'probability',
    read: async (args) => {
      const value = wholeArg(args, 'probability', 'probability') ?? null;
      return { value, shown: value === null ? NOTHING : `${value}%` };
    },
  } satisfies Field,
  closeDate: {
    key: 'close_date',
    label: 'close date',
    read: async (args) => {
      const value = dateArg(args, 'close_date', 'close date') ?? null;
      return { value, shown: value === null ? NOTHING : formatDate(value) };
    },
  } satisfies Field,
  followUpDate: {
    key: 'follow_up_date',
    label: 'follow-up date',
    read: async (args) => {
      const value = dateArg(args, 'follow_up_date', 'follow-up date') ?? null;
      return { value, shown: value === null ? NOTHING : formatDate(value) };
    },
  } satisfies Field,
  followUpDone: {
    key: 'follow_up_done',
    label: 'follow-up',
    read: async (args) => ({
      value: args.follow_up_done === true,
      shown: args.follow_up_done === true ? 'done' : 'not done',
    }),
  } satisfies Field,
  kind: {
    key: 'kind',
    label: 'type',
    read: async (args) => {
      const kind = requiredChoice(args, 'kind', LOGGED_KINDS);
      return { value: kind, shown: KIND_LABELS[kind] };
    },
  } satisfies Field,
};

/** The fields an edit names, read and shown, with the API's body. */
async function readEdit(args: ToolArguments, editable: Field[], current: (field: Field) => string) {
  const parts: string[] = [];
  const body: Record<string, unknown> = {};
  for (const field of editable.filter((f) => f.key in args)) {
    const { value, shown } = await field.read(args);
    const was = current(field);
    if (shown === was) continue;
    parts.push(`${field.label} from ${was} to ${shown}`);
    body[field.apiKey ?? field.key] = value;
  }
  if (!parts.length) throw new Error('Nothing would change: give a field with a new value');
  return { words: parts.join(', '), body };
}

function editChange<R extends { id: number; name: string }>(
  name: string,
  path: RecordPath,
  what: string,
  load: (id: number) => Promise<R>,
  editable: Field[],
  shownNow: (record: R, field: Field) => string,
): Change {
  return change(name, `edit the ${what}`, async (args) => {
    const record = await load(idArg(args, 'id', what));
    const { words, body } = await readEdit(args, editable, (field) => shownNow(record, field));
    const make = () => apiRequest(`/${path}/${record.id}`, { method: 'PATCH', body });
    return { line: ['Edit ', link(path, record), `: ${words}`], make };
  });
}

const organizationNow = (o: Organization, field: Field): string =>
  field.key === 'notes'
    ? showText(o.notes, true)
    : showText(o[field.key as 'name' | 'website' | 'industry']);

const contactNow = (c: Contact, field: Field): string => {
  if (field.key === 'organization_id') return showText(c.organization_name);
  if (field.key === 'status') return statusInfo(c.status).label;
  if (field.key === 'notes') return showText(c.notes, true);
  return showText(c[field.key as 'name' | 'email' | 'phone' | 'job_title']);
};

const dealNow = (d: Deal, field: Field): string => {
  const shown: Record<string, string> = {
    name: d.name,
    organization_id: d.organization_name,
    contact_id: showText(d.contact_name),
    stage: stageLabel(d.stage),
    value: formatMoney(d.value_cents),
    probability: `${d.probability}%`,
    close_date: formatDate(d.close_date),
    lost_reason: showText(d.lost_reason, true),
    notes: showText(d.notes, true),
  };
  return shown[field.key];
};

const editOrganization = editChange(
  'edit_organization',
  'organizations',
  'organization',
  getOrganization,
  [fields.name, fields.website, fields.industry, fields.notes],
  organizationNow,
);

const editContact = editChange(
  'edit_contact',
  'contacts',
  'contact',
  getContact,
  [
    fields.name,
    fields.email,
    fields.phone,
    fields.jobTitle,
    fields.notes,
    fields.organization,
    fields.status,
  ],
  contactNow,
);

const editDeal = editChange(
  'edit_deal',
  'deals',
  'deal',
  getDeal,
  [
    fields.name,
    fields.organization,
    fields.contact,
    fields.stage,
    fields.value,
    fields.probability,
    fields.closeDate,
    fields.lostReason,
    fields.notes,
  ],
  dealNow,
);

/** Reads the fields an addition names: their words, in order, and the API's body. */
async function readAddition(args: ToolArguments, given: Field[]) {
  const words: string[] = [];
  const body: Record<string, unknown> = {};
  for (const field of given.filter((f) => f.key in args && args[f.key] !== null)) {
    const { value, shown } = await field.read(args);
    if (value === null) continue;
    words.push(shown);
    body[field.apiKey ?? field.key] = value;
  }
  return { words, body };
}

function required(args: ToolArguments, key: string, message: string) {
  if (textArg(args, key) === undefined) throw new Error(message);
}

/** Words that come at the end of an addition's line, and the fields they send. */
type Extra = (args: ToolArguments) => { words: string; body: Record<string, unknown> };

const noExtra: Extra = () => ({ words: '', body: {} });

function addChange(
  name: string,
  what: string,
  path: RecordPath,
  given: Field[],
  check: (args: ToolArguments) => void,
  extra: Extra = noExtra,
): Change {
  const article = /^[aeiou]/.test(what) ? 'an' : 'a';
  return change(name, `add the ${what}`, async (args) => {
    check(args);
    const { words, body } = await readAddition(args, given);
    const end = extra(args);
    const make = () => apiRequest(`/${path}`, { method: 'POST', body: { ...body, ...end.body } });
    return { line: [`Add ${article} ${what}: ${words.join(', ')}${end.words}`], make };
  });
}

const addOrganization = addChange(
  'add_organization',
  'organization',
  'organizations',
  [fields.name, fields.industry, fields.website, fields.notes],
  (args) => required(args, 'name', 'Give the organization a name'),
);

const addContact = addChange(
  'add_contact',
  'contact',
  'contacts',
  [
    fields.name,
    fields.jobTitle,
    fields.organization,
    fields.status,
    fields.email,
    fields.phone,
    fields.notes,
  ],
  (args) => required(args, 'name', 'Give the contact a name'),
);

const addDeal = addChange(
  'add_deal',
  'deal',
  'deals',
  [
    fields.name,
    fields.organization,
    fields.contact,
    fields.value,
    fields.stage,
    fields.probability,
    fields.notes,
  ],
  (args) => {
    required(args, 'name', 'Give the deal a name');
    idArg(args, 'organization_id', 'organization');
    if (wholeArg(args, 'value', 'value') === undefined)
      throw new Error('Give the deal a value in whole US dollars');
  },
  (args) => {
    const close = dateArg(args, 'close_date', 'close date');
    return close
      ? { words: `, closing ${formatDate(close)}`, body: { close_date: close } }
      : { words: '', body: {} };
  },
);

/** The deal or contact an activity is logged on, with its link. */
async function loggedOn(
  args: ToolArguments,
): Promise<{ part: LinePart; body: Record<string, number> }> {
  const onDeal = args.deal_id !== undefined && args.deal_id !== null;
  const onContact = args.contact_id !== undefined && args.contact_id !== null;
  if (onDeal === onContact) throw new Error('Name one deal or one contact, not both or neither');
  if (onDeal) {
    const deal = await getDeal(idArg(args, 'deal_id', 'deal'));
    return { part: link('deals', deal), body: { deal_id: deal.id } };
  }
  const contact = await getContact(idArg(args, 'contact_id', 'contact'));
  return { part: link('contacts', contact), body: { contact_id: contact.id } };
}

function kindWords(kind: LoggedKind): string {
  const label = KIND_LABELS[kind].toLowerCase();
  return /^[aeiou]/.test(label) ? `an ${label}` : `a ${label}`;
}

const logActivity = change('log_activity', 'log the activity', async (args) => {
  const kind = requiredChoice(args, 'kind', LOGGED_KINDS);
  const description = textArg(args, 'description');
  if (!description) throw new Error('Give a description');
  const followUp = dateArg(args, 'follow_up_date', 'follow-up date') ?? null;
  const { part, body } = await loggedOn(args);
  const line: LinePart[] = [
    `Log ${kindWords(kind)} on `,
    part,
    `: ${description}${followUp ? `. Follow up on ${formatDate(followUp)}` : ''}`,
  ];
  const make = () =>
    apiRequest('/activities', {
      method: 'POST',
      body: { kind, description, follow_up_date: followUp, ...body },
    });
  return { line, make };
});

async function findActivity(args: ToolArguments): Promise<Activity> {
  const id = idArg(args, 'id', 'activity');
  const onDeal = args.deal_id !== undefined && args.deal_id !== null;
  const timeline = onDeal
    ? await apiRequest<Activity[]>(`/deals/${idArg(args, 'deal_id', 'deal')}/timeline`)
    : await apiRequest<Activity[]>(`/contacts/${idArg(args, 'contact_id', 'contact')}/timeline`);
  const activity = timeline.find((entry) => entry.id === id);
  if (!activity) throw new Error("That activity isn't on that record");
  if (activity.is_system) throw new Error("Accountable's own entries can't be edited");
  return activity;
}

const activityNow = (a: Activity, field: Field): string => {
  const shown: Record<string, string> = {
    kind: KIND_LABELS[a.kind],
    description: showText(a.description, true),
    follow_up_date: a.follow_up_date ? formatDate(a.follow_up_date) : NOTHING,
    follow_up_done: a.follow_up_done ? 'done' : 'not done',
  };
  return shown[field.key];
};

const editActivity = change('edit_activity', 'edit the activity', async (args) => {
  const activity = await findActivity(args);
  const editable = [fields.kind, fields.description, fields.followUpDate, fields.followUpDone];
  const { words, body } = await readEdit(args, editable, (field) => activityNow(activity, field));
  const record: LinePart = activity.deal_id
    ? link('deals', { id: activity.deal_id, name: activity.deal_name ?? '' })
    : link('contacts', { id: activity.contact_id ?? 0, name: activity.contact_name ?? '' });
  const kind = KIND_LABELS[activity.kind].toLowerCase();
  const make = () => apiRequest(`/activities/${activity.id}`, { method: 'PATCH', body });
  return { line: [`Edit the ${kind} on `, record, `: ${words}`], make };
});

/** The CRM's tools, lookups first. The Copilot's list takes them from here. */
export const crmTools: Tool[] = [
  search,
  findOrganizations,
  openOrganization,
  findContacts,
  openContact,
  findDeals,
  openDeal,
  getPipeline,
  getDashboard,
  addOrganization,
  editOrganization,
  addContact,
  editContact,
  addDeal,
  editDeal,
  moveDeal,
  logActivity,
  editActivity,
];
