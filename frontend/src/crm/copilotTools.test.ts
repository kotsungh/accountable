import type { Change, Lookup, ToolArguments } from '../copilot/tools';
import {
  aContact,
  aContactDetail,
  aDashboard,
  aDeal,
  anActivity,
  anOrganization,
  anOrganizationDetail,
  aPipeline,
} from '../test/fixtures';
import { fakeServer } from '../test/render';
import { crmTools } from './copilotTools';

function lookup(name: string): Lookup {
  const tool = crmTools.find((t) => t.name === name);
  if (tool?.kind !== 'lookup') throw new Error(`No lookup ${name}`);
  return tool;
}

function change(name: string): Change {
  const tool = crmTools.find((t) => t.name === name);
  if (tool?.kind !== 'change') throw new Error(`No change ${name}`);
  return tool;
}

/** The change's line as the panel reads it, with links shown as [name](address). */
async function proposed(name: string, args: ToolArguments) {
  const { line, make } = await change(name).propose(args);
  const text = line.map((part) =>
    typeof part === 'string' ? part : `[${part.text}](${part.href})`,
  );
  return { line: text.join(''), make };
}

const searchAnswer = {
  organizations: { total: 1, matches: [{ id: 1, name: 'Acme', industry: 'Retail' }] },
  contacts: { total: 0, matches: [] },
  deals: {
    total: 2,
    matches: [{ id: 7, name: 'Acme store rollout', organization_name: 'Acme', stage: 'proposal' }],
  },
};

describe('the lookups', () => {
  it('search asks the search route and counts every match', async () => {
    const { requests } = fakeServer({ 'GET /api/search': { body: searchAnswer } });
    const tool = lookup('search');
    expect(tool.running({ text: 'Acme' })).toBe('Searching for “Acme”…');
    const { result, done } = await tool.run({ text: ' Acme ' });
    expect(requests[0].path).toBe('/api/search?q=Acme');
    expect(result).toEqual(searchAnswer);
    expect(done).toBe('Found 3 matches for “Acme”');
  });

  it('search refuses fewer than 2 characters without asking', async () => {
    const { requests } = fakeServer({});
    await expect(lookup('search').run({ text: 'A' })).rejects.toThrow('at least 2 characters');
    expect(requests).toEqual([]);
  });

  it('finds deals closing within dates, with its line while running and once done', async () => {
    const deals = [
      aDeal({ id: 1, name: 'Before', close_date: '2026-11-30' }),
      aDeal({ id: 2, name: 'First day', close_date: '2026-12-01' }),
      aDeal({ id: 3, name: 'Last day', close_date: '2026-12-31' }),
      aDeal({ id: 4, name: 'After', close_date: '2027-01-01' }),
    ];
    const { requests } = fakeServer({ 'GET /api/deals': { body: deals } });
    const args = { close_from: '2026-12-01', close_to: '2026-12-31' };
    const tool = lookup('find_deals');
    expect(tool.running(args)).toBe('Finding deals closing Dec 1, 2026 to Dec 31, 2026…');
    const { result, done } = await tool.run(args);
    expect(requests.map((r) => r.path)).toEqual(['/api/deals']);
    expect(done).toBe('Found 2 deals closing Dec 1, 2026 to Dec 31, 2026');
    expect(result).toMatchObject({
      total: 2,
      records: [
        {
          id: 2,
          name: 'First day',
          value: 24_000,
          stage: 'proposal',
          organization: 'Harbour Logistics',
        },
        { id: 3, name: 'Last day' },
      ],
    });
  });

  it('filters deals by every filter at once, ignoring case', async () => {
    const deals = [
      aDeal({ id: 1, name: 'Fleet tracking', value_cents: 2_400_000, is_late: true }),
      aDeal({ id: 2, name: 'Fleet tracking 2', value_cents: 900_000, is_late: true }),
      aDeal({ id: 3, name: 'Fleet tracking 3', stage: 'won', value_cents: 2_400_000 }),
      aDeal({ id: 4, name: 'Other', organization_name: 'Acme', value_cents: 2_400_000 }),
    ];
    fakeServer({ 'GET /api/deals': { body: deals } });
    const args = {
      name: 'FLEET',
      stage: 'proposal',
      organization: 'harbour',
      contact: 'maria',
      value_from: 10_000,
      value_to: 50_000,
      late: true,
    };
    const { result, done } = await lookup('find_deals').run(args);
    expect(result).toMatchObject({ total: 1, records: [{ id: 1 }] });
    expect(done).toBe(
      'Found 1 deal named like “FLEET” in Proposal at “harbour” with “maria” worth $10,000 to $50,000 running late',
    );
  });

  it('gives at most 50 records, with how many match in all', async () => {
    const deals = Array.from({ length: 70 }, (_, i) => aDeal({ id: i + 1, name: `Deal ${i + 1}` }));
    fakeServer({ 'GET /api/deals': { body: deals } });
    const { result, done } = await lookup('find_deals').run({});
    const { total, records } = result as { total: number; records: unknown[] };
    expect(total).toBe(70);
    expect(records).toHaveLength(50);
    expect(done).toBe('Found 70 deals');
  });

  it('refuses a date that is not YYYY-MM-DD, and a stage that does not exist', async () => {
    fakeServer({ 'GET /api/deals': { body: [] } });
    await expect(lookup('find_deals').run({ close_from: 'Dec 1' })).rejects.toThrow('YYYY-MM-DD');
    await expect(lookup('find_deals').run({ stage: 'closing' })).rejects.toThrow(
      'Choose the stage from: new, qualified',
    );
    await expect(lookup('find_deals').run({ value_from: 'lots' })).rejects.toThrow('whole number');
  });

  it('finds organizations by name and industry', async () => {
    fakeServer({
      'GET /api/organizations': {
        body: [anOrganization(), anOrganization({ id: 2, name: 'Acme', industry: 'Retail' })],
      },
    });
    const tool = lookup('find_organizations');
    expect(tool.running({ industry: 'Retail' })).toBe('Finding organizations in Retail…');
    const { result, done } = await tool.run({ industry: 'retail' });
    expect(result).toMatchObject({
      total: 1,
      records: [{ id: 2, name: 'Acme', open_value: 24_000 }],
    });
    expect(done).toBe('Found 1 organization in retail');
  });

  it('finds contacts by name, status and organization', async () => {
    fakeServer({
      'GET /api/contacts': {
        body: [aContact(), aContact({ id: 11, name: 'Sam Lee', status: 'lead' })],
      },
    });
    const tool = lookup('find_contacts');
    const args = { status: 'lead', organization: 'Harbour' };
    expect(tool.running(args)).toBe('Finding contacts at “Harbour” with the status Lead…');
    const { result, done } = await tool.run(args);
    expect(result).toMatchObject({ total: 1, records: [{ id: 11, name: 'Sam Lee' }] });
    expect(done).toBe('Found 1 contact at “Harbour” with the status Lead');
  });

  it('opens a deal with its timeline', async () => {
    const { requests } = fakeServer({
      'GET /api/deals/100': { body: aDeal() },
      'GET /api/deals/100/timeline': {
        body: [
          anActivity({
            kind: 'note',
            deal_id: 100,
            deal_name: 'Fleet tracking',
            created_by_name: null,
          }),
        ],
      },
    });
    const tool = lookup('open_deal');
    expect(tool.running({ id: 100 })).toBe('Opening a deal…');
    const { result, done } = await tool.run({ id: 100 });
    expect(requests.map((r) => r.path).sort()).toEqual([
      '/api/deals/100',
      '/api/deals/100/timeline',
    ]);
    expect(done).toBe('Opened Fleet tracking');
    expect(result).toMatchObject({
      deal: { id: 100, name: 'Fleet tracking' },
      timeline: { total: 1, records: [{ kind: 'note', added_by: 'Sample data' }] },
    });
  });

  it('refuses an id that is not a number', async () => {
    fakeServer({});
    await expect(lookup('open_deal').run({ id: 'Acme' })).rejects.toThrow(
      "Give the deal's id as a number",
    );
  });

  it('opens an organization and a contact', async () => {
    fakeServer({
      'GET /api/organizations/1': { body: anOrganizationDetail() },
      'GET /api/contacts/10': { body: aContactDetail() },
      'GET /api/contacts/10/timeline': { body: [anActivity()] },
    });
    await expect(lookup('open_organization').run({ id: 1 })).resolves.toMatchObject({
      done: 'Opened Harbour Logistics',
      result: {
        organization: { name: 'Harbour Logistics' },
        contacts: { total: 1 },
        deals: { total: 1 },
      },
    });
    await expect(lookup('open_contact').run({ id: '10' })).resolves.toMatchObject({
      done: 'Opened Maria Lopez',
      result: { contact: { name: 'Maria Lopez' }, timeline: { total: 1 } },
    });
  });

  it('reads the pipeline, with at most 8 deals a column', async () => {
    const deals = Array.from({ length: 12 }, (_, i) => aDeal({ id: i + 1, stage: 'new' }));
    fakeServer({ 'GET /api/pipeline': { body: aPipeline(deals) } });
    const { result, done } = await lookup('get_pipeline').run({});
    expect(done).toBe('Read the pipeline: 12 open deals');
    const columns = (
      result as { columns: { stage: string; count: number; first_deals: unknown[] }[] }
    ).columns;
    expect(columns[0]).toMatchObject({ stage: 'new', count: 12 });
    expect(columns[0].first_deals).toHaveLength(8);
  });

  it('reads the dashboard', async () => {
    fakeServer({ 'GET /api/dashboard': { body: aDashboard({ follow_ups: [anActivity()] }) } });
    const { result, done } = await lookup('get_dashboard').run({});
    expect(done).toBe('Read the dashboard');
    expect(result).toMatchObject({
      open: { count: 12, value: 480_000 },
      won_this_month: { count: 2, value: 90_000 },
      follow_ups: { total: 1 },
    });
  });
});

describe('the changes', () => {
  it('words a move with the current and new stage, and moves it to the top once made', async () => {
    const { requests } = fakeServer({
      'GET /api/deals/100': { body: aDeal() },
      'POST /api/deals/100/move': { body: aDeal({ stage: 'negotiation' }) },
    });
    const { line, make } = await proposed('move_deal', { id: 100, stage: 'Negotiation' });
    expect(line).toBe('Move [Fleet tracking](/deals/100) from Proposal to Negotiation');
    expect(requests.map((r) => r.method)).toEqual(['GET']);
    await make();
    expect(requests[1]).toMatchObject({
      method: 'POST',
      path: '/api/deals/100/move',
      body: { stage: 'negotiation', index: null, lost_reason: null },
    });
  });

  it('words a move to Lost with its reason', async () => {
    fakeServer({ 'GET /api/deals/100': { body: aDeal({ stage: 'negotiation' }) } });
    const { line } = await proposed('move_deal', {
      id: 100,
      stage: 'lost',
      lost_reason: 'chose a cheaper supplier',
    });
    expect(line).toBe(
      'Move [Fleet tracking](/deals/100) from Negotiation to Lost. Reason: chose a cheaper supplier',
    );
  });

  it('refuses a move to the stage the deal is in', async () => {
    fakeServer({ 'GET /api/deals/100': { body: aDeal() } });
    await expect(change('move_deal').propose({ id: 100, stage: 'proposal' })).rejects.toThrow(
      'Fleet tracking is already in Proposal',
    );
  });

  it('words an edit with each field from its current value to the new one', async () => {
    const { requests } = fakeServer({
      'GET /api/organizations/1': { body: anOrganizationDetail() },
      'PATCH /api/organizations/1': { body: anOrganizationDetail() },
    });
    const { line, make } = await proposed('edit_organization', {
      id: 1,
      website: 'harbourlogistics.example',
      industry: 'Logistics',
    });
    expect(line).toBe(
      'Edit [Harbour Logistics](/organizations/1): website from harbour.example to harbourlogistics.example',
    );
    await make();
    expect(requests[1]).toMatchObject({
      method: 'PATCH',
      path: '/api/organizations/1',
      body: { website: 'harbourlogistics.example' },
    });
  });

  it('edits a deal: value in dollars, close date, contact and notes', async () => {
    const { requests } = fakeServer({
      'GET /api/deals/100': { body: aDeal() },
      'GET /api/contacts/11': { body: aContactDetail({ id: 11, name: 'Sam Lee' }) },
      'PATCH /api/deals/100': { body: aDeal() },
    });
    const { line, make } = await proposed('edit_deal', {
      id: 100,
      value: 30_000,
      close_date: '2027-02-01',
      contact_id: 11,
      notes: 'Wants a pilot first',
    });
    expect(line).toBe(
      'Edit [Fleet tracking](/deals/100): main contact from Maria Lopez to Sam Lee, value from $24,000 to $30,000, close date from Jan 15, 2027 to Feb 1, 2027, notes from nothing to “Wants a pilot first”',
    );
    await make();
    expect(requests.at(-1)?.body).toEqual({
      contact_id: 11,
      value_cents: 3_000_000,
      close_date: '2027-02-01',
      notes: 'Wants a pilot first',
    });
  });

  it('edits a contact, and refuses an edit that changes nothing', async () => {
    fakeServer({ 'GET /api/contacts/10': { body: aContactDetail() } });
    await expect(
      proposed('edit_contact', { id: 10, status: 'customer', job_title: 'COO' }),
    ).resolves.toMatchObject({
      line: 'Edit [Maria Lopez](/contacts/10): job title from Head of procurement to COO, status from Qualified to Customer',
    });
    await expect(change('edit_contact').propose({ id: 10, name: 'Maria Lopez' })).rejects.toThrow(
      'Nothing would change',
    );
  });

  it('words a new deal as the spec does, and adds it once made', async () => {
    const { requests } = fakeServer({
      'GET /api/organizations/3': {
        body: anOrganizationDetail({ id: 3, name: 'Northwind Health' }),
      },
      'POST /api/deals': { status: 201, body: aDeal() },
    });
    const { line, make } = await proposed('add_deal', {
      name: 'Northwind support renewal',
      organization_id: 3,
      value: 12_000,
      stage: 'new',
      close_date: '2027-02-01',
    });
    expect(line).toBe(
      'Add a deal: Northwind support renewal, Northwind Health, $12,000, New, closing Feb 1, 2027',
    );
    await make();
    expect(requests.at(-1)).toMatchObject({
      method: 'POST',
      path: '/api/deals',
      body: {
        name: 'Northwind support renewal',
        organization_id: 3,
        value_cents: 1_200_000,
        stage: 'new',
        close_date: '2027-02-01',
      },
    });
  });

  it('refuses a new deal without an organization or value', async () => {
    fakeServer({});
    await expect(change('add_deal').propose({ name: 'X', value: 5 })).rejects.toThrow(
      "Give the organization's id as a number",
    );
    await expect(change('add_deal').propose({ name: 'X', organization_id: 3 })).rejects.toThrow(
      'Give the deal a value',
    );
  });

  it('words a new organization and a new contact', async () => {
    const { requests } = fakeServer({
      'GET /api/organizations/1': { body: anOrganizationDetail() },
      'POST /api/organizations': { status: 201, body: anOrganizationDetail() },
    });
    const organization = await proposed('add_organization', {
      name: 'Bright Bakery',
      industry: 'Food',
      website: '',
    });
    expect(organization.line).toBe('Add an organization: Bright Bakery, Food');
    await organization.make();
    expect(requests.at(-1)?.body).toEqual({
      name: 'Bright Bakery',
      industry: 'Food',
    });
    const contact = await proposed('add_contact', {
      name: 'Ann Bell',
      organization_id: 1,
      status: 'lead',
    });
    expect(contact.line).toBe('Add a contact: Ann Bell, Harbour Logistics, Lead');
    await expect(change('add_contact').propose({})).rejects.toThrow('Give the contact a name');
  });

  it('words a note with its follow-up, and logs it once made', async () => {
    const { requests } = fakeServer({
      'GET /api/deals/100': { body: aDeal({ name: 'Acme store rollout' }) },
      'POST /api/activities': { status: 201, body: anActivity() },
    });
    const { line, make } = await proposed('log_activity', {
      kind: 'note',
      description: 'Asked for a revised quote',
      deal_id: 100,
      follow_up_date: '2027-01-12',
    });
    expect(line).toBe(
      'Log a note on [Acme store rollout](/deals/100): Asked for a revised quote. Follow up on Jan 12, 2027',
    );
    await make();
    expect(requests.at(-1)?.body).toEqual({
      kind: 'note',
      description: 'Asked for a revised quote',
      follow_up_date: '2027-01-12',
      deal_id: 100,
    });
  });

  it('logs an email on a contact, and needs one record', async () => {
    fakeServer({ 'GET /api/contacts/10': { body: aContactDetail() } });
    const { line } = await proposed('log_activity', {
      kind: 'email',
      description: 'Sent the brochure',
      contact_id: 10,
    });
    expect(line).toBe('Log an email on [Maria Lopez](/contacts/10): Sent the brochure');
    await expect(
      change('log_activity').propose({
        kind: 'call',
        description: 'Hi',
        deal_id: 1,
        contact_id: 2,
      }),
    ).rejects.toThrow('Name one deal or one contact');
    await expect(
      change('log_activity').propose({ kind: 'fax', description: 'Hi' }),
    ).rejects.toThrow('Choose the kind from: note, call, email, meeting');
  });

  it('edits a logged activity, such as marking its follow-up done', async () => {
    const activity = anActivity({
      id: 5,
      deal_id: 100,
      deal_name: 'Fleet tracking',
      contact_id: null,
      follow_up_date: '2027-01-12',
    });
    const { requests } = fakeServer({
      'GET /api/deals/100/timeline': { body: [activity] },
      'PATCH /api/activities/5': { body: activity },
    });
    const { line, make } = await proposed('edit_activity', {
      id: 5,
      deal_id: 100,
      follow_up_done: true,
    });
    expect(line).toBe(
      'Edit the call on [Fleet tracking](/deals/100): follow-up from not done to done',
    );
    await make();
    expect(requests.at(-1)).toMatchObject({ method: 'PATCH', body: { follow_up_done: true } });
  });

  it("refuses an activity that isn't on the record, or that Accountable wrote", async () => {
    fakeServer({
      'GET /api/contacts/10/timeline': { body: [anActivity({ id: 6, is_system: true })] },
    });
    await expect(
      change('edit_activity').propose({ id: 5, contact_id: 10, kind: 'note' }),
    ).rejects.toThrow("That activity isn't on that record");
    await expect(
      change('edit_activity').propose({ id: 6, contact_id: 10, kind: 'note' }),
    ).rejects.toThrow("Accountable's own entries can't be edited");
  });
});
