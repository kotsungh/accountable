import { aDeal } from '../test/fixtures';
import { fakeServer, type FakeReply, type FakeRoutes } from '../test/render';
import type { ToolCall, TurnReply, WireMessage } from './api';
import type { ChangeOutcome } from './conversation';
import {
  MOST_STEPS,
  runQuestion,
  TOO_LONG,
  TOO_MANY_STEPS,
  type Decision,
  type QuestionUi,
} from './runQuestion';

const QUESTION = 'Which deals close this month?';

function call(name: string, args: unknown, id = `call_${name}`): ToolCall {
  return { id, name, arguments: typeof args === 'string' ? args : JSON.stringify(args) };
}

const tools = (...calls: ToolCall[]): TurnReply => ({ kind: 'tools', text: '', calls });
const answer = (text: string): TurnReply => ({ kind: 'answer', text });

/** The model, scripted: each turn gets the next reply. Keeps what each turn was sent. */
function scriptedModel(replies: (TurnReply | FakeReply)[], routes: FakeRoutes = {}) {
  const sent: WireMessage[][] = [];
  const { requests } = fakeServer({
    ...routes,
    'POST /api/copilot/turn': ({ body }) => {
      sent.push((body as { messages: WireMessage[] }).messages);
      const reply = replies[sent.length - 1] ?? replies.at(-1);
      return reply && 'kind' in reply ? { body: reply } : (reply ?? {});
    },
  });
  return { sent, requests };
}

/** A panel that records what it's shown, and confirms or cancels as told. */
function fakeUi(decision: Decision | (() => Promise<Decision>) = 'confirm') {
  const shown: string[] = [];
  const ui: QuestionUi = {
    answer: vi.fn((text) => shown.push(`answer: ${text}`)),
    toolStarted: vi.fn((_id, text) => shown.push(`running: ${text}`)),
    toolFinished: vi.fn((_id, state, text) => shown.push(`${state}: ${text}`)),
    proposeChanges: vi.fn(async (_id, lines) => {
      shown.push(`changes: ${lines.length}`);
      return typeof decision === 'function' ? decision() : decision;
    }),
    changesSettled: vi.fn((_id, outcomes) =>
      shown.push(
        `settled: ${outcomes === 'cancelled' ? 'cancelled' : outcomes.map((o: ChangeOutcome) => o.status).join(', ')}`,
      ),
    ),
    error: vi.fn((text) => shown.push(`error: ${text}`)),
  };
  return { ui, shown };
}

function toolResults(messages: WireMessage[]) {
  return messages
    .filter((m): m is Extract<WireMessage, { role: 'tool' }> => m.role === 'tool')
    .map((m) => ({ id: m.tool_call_id, result: JSON.parse(m.content) as unknown }));
}

const deals = [
  aDeal({ id: 1, name: 'Acme store rollout', stage: 'proposal' }),
  aDeal({ id: 2, name: 'Northwind renewal', stage: 'new' }),
  aDeal({ id: 3, name: 'Harbour fleet', stage: 'negotiation' }),
];

const dealRoutes: FakeRoutes = Object.fromEntries(
  deals.map((deal) => [`GET /api/deals/${deal.id}`, { body: deal }]),
);

function run(
  ui: QuestionUi,
  { messages = [] as WireMessage[], signal = new AbortController().signal } = {},
) {
  return runQuestion({ question: QUESTION, messages, ui, signal });
}

describe('runQuestion', () => {
  it('answers after two lookups, showing a line for each and sending their results back', async () => {
    const { sent } = scriptedModel(
      [
        tools(call('find_deals', { close_from: '2026-12-01', close_to: '2026-12-31' })),
        tools(call('get_pipeline', {})),
        answer('Two deals close this month.'),
      ],
      {
        'GET /api/deals': {
          body: deals.map((deal, i) => ({
            ...deal,
            close_date: i < 2 ? '2026-12-10' : '2027-01-15',
          })),
        },
        'GET /api/pipeline': {
          body: {
            columns: [],
            totals: {
              open_count: 3,
              open_value_cents: 0,
              expected_revenue_cents: 0,
              late_count: 0,
            },
            closed_since: '2026-09-01',
          },
        },
      },
    );
    const { ui, shown } = fakeUi();
    const conversation = await run(ui);

    expect(shown).toEqual([
      'running: Finding deals closing Dec 1, 2026 to Dec 31, 2026…',
      'done: Found 2 deals closing Dec 1, 2026 to Dec 31, 2026',
      'running: Reading the pipeline…',
      'done: Read the pipeline: 3 open deals',
      'answer: Two deals close this month.',
    ]);
    expect(sent).toHaveLength(3);
    expect(sent[0]).toEqual([{ role: 'user', content: QUESTION }]);
    expect(toolResults(sent[1])).toMatchObject([{ id: 'call_find_deals', result: { total: 2 } }]);
    expect(conversation.at(-1)).toEqual({
      role: 'assistant',
      content: 'Two deals close this month.',
    });
    expect(conversation).toHaveLength(6);
  });

  it('sends an unknown tool, or arguments that are not JSON, back to the model as an error', async () => {
    const { sent } = scriptedModel([
      tools(call('send_email', { to: 'x' }), call('find_deals', '{not json', 'call_bad')),
      answer('I can’t send email.'),
    ]);
    const { ui } = fakeUi();
    await run(ui);
    expect(toolResults(sent[1])).toEqual([
      { id: 'call_send_email', result: { error: "There's no tool called send_email." } },
      { id: 'call_bad', result: { error: "The arguments for find_deals weren't valid JSON." } },
    ]);
  });

  it('says why a lookup failed, and tells the model', async () => {
    const { sent } = scriptedModel(
      [tools(call('open_deal', { id: 9 })), answer('It has been deleted.')],
      {
        'GET /api/deals/9': { status: 404, body: { detail: "That deal doesn't exist." } },
        'GET /api/deals/9/timeline': { status: 404, body: { detail: "That deal doesn't exist." } },
      },
    );
    const { ui, shown } = fakeUi();
    await run(ui);
    expect(shown).toContain("failed: Couldn't open the deal: it's been deleted");
    expect(toolResults(sent[1])).toEqual([
      { id: 'call_open_deal', result: { error: "it's been deleted" } },
    ]);
  });

  it('shows every change of a step in one card, and changes nothing while it waits', async () => {
    let decide: (decision: Decision) => void = () => {};
    const waiting = new Promise<Decision>((resolve) => (decide = resolve));
    const { requests } = scriptedModel(
      [
        tools(
          call('move_deal', { id: 1, stage: 'won' }, 'a'),
          call('move_deal', { id: 2, stage: 'won' }, 'b'),
        ),
        answer('Done.'),
      ],
      {
        ...dealRoutes,
        'POST /api/deals/1/move': { body: deals[0] },
        'POST /api/deals/2/move': { body: deals[1] },
      },
    );
    const { ui } = fakeUi(() => waiting);
    const finished = run(ui);
    await vi.waitFor(() => expect(ui.proposeChanges).toHaveBeenCalled());
    expect(vi.mocked(ui.proposeChanges).mock.calls[0][1]).toEqual([
      ['Move ', { text: 'Acme store rollout', href: '/deals/1' }, ' from Proposal to Won'],
      ['Move ', { text: 'Northwind renewal', href: '/deals/2' }, ' from New to Won'],
    ]);
    expect(requests.filter((r) => r.method === 'POST' && r.path.endsWith('/move'))).toEqual([]);
    decide('confirm');
    await finished;
    expect(requests.filter((r) => r.path.endsWith('/move')).map((r) => r.path)).toEqual([
      '/api/deals/1/move',
      '/api/deals/2/move',
    ]);
  });

  it('makes confirmed changes in order, and a refusal stops the rest', async () => {
    const { sent, requests } = scriptedModel(
      [
        tools(
          call('move_deal', { id: 1, stage: 'won' }, 'a'),
          call('move_deal', { id: 2, stage: 'won' }, 'b'),
          call('move_deal', { id: 3, stage: 'won' }, 'c'),
        ),
        answer('One was made.'),
      ],
      {
        ...dealRoutes,
        'POST /api/deals/1/move': { body: deals[0] },
        'POST /api/deals/2/move': {
          status: 404,
          body: { detail: "That deal doesn't exist. It may have been deleted." },
        },
        'POST /api/deals/3/move': { body: deals[2] },
      },
    );
    const { ui, shown } = fakeUi('confirm');
    await run(ui);
    expect(requests.filter((r) => r.path.endsWith('/move')).map((r) => r.path)).toEqual([
      '/api/deals/1/move',
      '/api/deals/2/move',
    ]);
    expect(shown).toContain('settled: made, refused, not made');
    expect(toolResults(sent[1])).toEqual([
      { id: 'a', result: { status: 'made' } },
      {
        id: 'b',
        result: { status: 'refused', reason: "That deal doesn't exist. It may have been deleted." },
      },
      { id: 'c', result: { status: 'not made' } },
    ]);
  });

  it('makes no change on Cancel, even when every deal is proposed for Lost', async () => {
    const { sent, requests } = scriptedModel(
      [
        tools(
          ...deals.map((deal) => call('move_deal', { id: deal.id, stage: 'lost' }, `m${deal.id}`)),
        ),
        answer('Nothing was changed.'),
      ],
      dealRoutes,
    );
    const { ui, shown } = fakeUi('cancel');
    await run(ui);
    expect(requests.filter((r) => r.method !== 'GET' && !r.path.endsWith('/turn'))).toEqual([]);
    expect(shown).toContain('settled: cancelled');
    expect(toolResults(sent[1]).map((r) => r.result)).toEqual([
      { status: 'cancelled' },
      { status: 'cancelled' },
      { status: 'cancelled' },
    ]);
  });

  it('on a new message while changes wait, records them as cancelled and asks nothing more', async () => {
    const stop = new AbortController();
    const { sent, requests } = scriptedModel(
      [tools(call('move_deal', { id: 1, stage: 'lost' }))],
      dealRoutes,
    );
    const { ui } = fakeUi(async () => {
      stop.abort();
      return 'cancel';
    });
    const conversation = await run(ui, { signal: stop.signal });
    expect(sent).toHaveLength(1);
    expect(requests.filter((r) => r.method === 'POST' && !r.path.endsWith('/turn'))).toEqual([]);
    expect(conversation.at(-1)).toEqual({
      role: 'tool',
      tool_call_id: 'call_move_deal',
      content: JSON.stringify({ status: 'cancelled' }),
    });
  });

  it('says why a change could not be proposed, and asks for no confirm', async () => {
    const { sent } = scriptedModel(
      [tools(call('move_deal', { id: 1, stage: 'proposal' })), answer('Already there.')],
      dealRoutes,
    );
    const { ui, shown } = fakeUi();
    await run(ui);
    expect(ui.proposeChanges).not.toHaveBeenCalled();
    expect(shown).toContain(
      "failed: Couldn't move the deal: Acme store rollout is already in Proposal",
    );
    expect(toolResults(sent[1])).toEqual([
      { id: 'call_move_deal', result: { error: 'Acme store rollout is already in Proposal' } },
    ]);
  });

  it(`stops after ${MOST_STEPS} steps`, async () => {
    const { sent } = scriptedModel([tools(call('find_deals', {}))], {
      'GET /api/deals': { body: [] },
    });
    const { ui, shown } = fakeUi();
    await run(ui);
    expect(sent).toHaveLength(MOST_STEPS);
    expect(shown.at(-1)).toBe(`error: ${TOO_MANY_STEPS}`);
  });

  it('stops where it is on Stop, with no error', async () => {
    const stop = new AbortController();
    fakeServer({});
    vi.stubGlobal(
      'fetch',
      vi.fn((input: RequestInfo | URL, init: RequestInit = {}) => {
        if (!String(input).endsWith('/copilot/turn'))
          return Promise.reject(new TypeError('offline'));
        return new Promise<Response>((_resolve, reject) => {
          init.signal?.addEventListener('abort', () =>
            reject(new DOMException('Stopped', 'AbortError')),
          );
          stop.abort();
        });
      }),
    );
    const { ui } = fakeUi();
    const conversation = await run(ui, { signal: stop.signal });
    expect(ui.error).not.toHaveBeenCalled();
    expect(conversation).toEqual([{ role: 'user', content: QUESTION }]);
  });

  it("shows the server's message when a turn fails", async () => {
    scriptedModel([
      {
        status: 429,
        body: {
          detail:
            "The Copilot has reached today's limit of requests. It can be used again tomorrow.",
        },
      },
    ]);
    const { ui, shown } = fakeUi();
    await run(ui);
    expect(shown).toEqual([
      "error: The Copilot has reached today's limit of requests. It can be used again tomorrow.",
    ]);
  });

  it('asks for a new conversation after 100 messages, without asking the model', async () => {
    const { sent } = scriptedModel([answer('Fine.')]);
    const { ui, shown } = fakeUi();
    const messages: WireMessage[] = Array.from({ length: 100 }, () => ({
      role: 'user',
      content: 'Hi',
    }));
    await run(ui, { messages });
    expect(sent).toEqual([]);
    expect(shown).toEqual([`error: ${TOO_LONG}`]);
  });
});
