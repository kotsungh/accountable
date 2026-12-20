import { screen, within } from '@testing-library/react';
import { aDeal, anOrganization } from '../test/fixtures';
import { fakeServer, renderApp, type FakeReply, type FakeRoutes } from '../test/render';
import { aSession, TEST_AUTH_URL } from '../test/session';
import type { TurnReply, WireMessage } from './api';
import { EXAMPLE_QUESTIONS, NOT_SET_UP } from './CopilotPanel';
import { TOO_LONG, TOO_MANY_STEPS } from './runQuestion';

const answer = (text: string): TurnReply => ({ kind: 'answer', text });

const moveToWon: TurnReply = {
  kind: 'tools',
  text: '',
  calls: [
    { id: 'call_1', name: 'move_deal', arguments: JSON.stringify({ id: 100, stage: 'won' }) },
  ],
};

const pages: FakeRoutes = {
  'GET /api/organizations': { body: [anOrganization()] },
  'GET /api/organizations/industries': { body: [] },
  'GET /api/deals': { body: [aDeal()] },
  'GET /api/deals/100': { body: aDeal() },
};

/** The app at a page, with the Copilot set up and the model scripted turn by turn. */
function start({
  replies = [answer('Two deals close this month.')] as (TurnReply | FakeReply)[],
  status = { configured: true, model: 'openrouter/free' },
  routes = {} as FakeRoutes,
  route = '/organizations',
} = {}) {
  const sent: WireMessage[][] = [];
  const server = fakeServer({
    ...pages,
    ...routes,
    'GET /api/copilot': { body: status },
    'POST /api/copilot/turn': ({ body }) => {
      sent.push((body as { messages: WireMessage[] }).messages);
      const reply = replies[Math.min(sent.length, replies.length) - 1];
      return 'kind' in reply ? { body: reply } : reply;
    },
  });
  const app = renderApp(route);
  return { ...app, ...server, sent };
}

/** Holds requests to an address until released, or until they're stopped. */
function holdRequests(path: string) {
  const answerNow = vi.mocked(fetch).getMockImplementation();
  if (!answerNow) throw new Error('Start the fake server first');
  let release: () => void = () => {};
  const released = new Promise<void>((resolve) => (release = resolve));
  vi.mocked(fetch).mockImplementation(async (input, init) => {
    if (new URL(String(input), 'http://localhost').pathname === path) {
      await new Promise<void>((resolve, reject) => {
        void released.then(resolve);
        init?.signal?.addEventListener('abort', () =>
          reject(new DOMException('Stopped', 'AbortError')),
        );
      });
    }
    return answerNow(input, init);
  });
  return release;
}

const copilotButton = () => screen.findByRole('button', { name: 'Copilot' });
const panel = () => screen.getByRole('complementary', { name: 'Copilot' });
/** The conversation, without the live region that repeats its latest line. */
const talk = () => within(panel().querySelector<HTMLElement>('.copilot__body') ?? panel());
const box = () => screen.getByRole('textbox', { name: 'Ask the Copilot' });

async function openPanel(user: ReturnType<typeof start>['user']) {
  await user.click(await copilotButton());
  await within(panel()).findByText('openrouter/free');
}

async function ask(user: ReturnType<typeof start>['user'], question: string) {
  await user.type(box(), question);
  await user.keyboard('{Enter}');
}

describe('the Copilot panel', () => {
  it('opens and closes from its button, which says whether it is open', async () => {
    const { user } = start();
    const button = await copilotButton();
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('complementary', { name: 'Copilot' })).toBeNull();

    await openPanel(user);
    expect(button).toHaveAttribute('aria-expanded', 'true');
    expect(button).toHaveAttribute('aria-controls', panel().id);
    expect(box()).toHaveFocus();

    await user.click(button);
    expect(screen.queryByRole('complementary', { name: 'Copilot' })).toBeNull();
  });

  it('closes on Escape, sending focus back to the Copilot button', async () => {
    const { user } = start();
    await openPanel(user);
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('complementary', { name: 'Copilot' })).toBeNull();
    expect(await copilotButton()).toHaveFocus();

    await openPanel(user);
    await user.click(within(panel()).getByRole('button', { name: 'Close' }));
    expect(await copilotButton()).toHaveFocus();
  });

  it('shows the first view: the line, the example questions and the note about OpenRouter', async () => {
    const { user } = start();
    await openPanel(user);
    const view = within(panel());
    expect(
      view.getByText('Ask about your customers and deals, or ask for a change.'),
    ).toBeVisible();
    expect(EXAMPLE_QUESTIONS.map((q) => view.getByRole('button', { name: q }))).toHaveLength(3);
    expect(panel()).toHaveTextContent(/are sent to OpenRouter\. The Copilot can make mistakes/);
  });

  it('asks an example question when it is chosen, and shows the answer', async () => {
    const { user, sent } = start();
    await openPanel(user);
    await user.click(screen.getByRole('button', { name: 'Which deals close this month?' }));
    expect(await talk().findByText('Two deals close this month.')).toBeVisible();
    expect(sent[0]).toEqual([{ role: 'user', content: 'Which deals close this month?' }]);
    expect(talk().getByText('Which deals close this month?')).toBeVisible();
  });

  it('sends on Enter, and starts a new line on Shift+Enter', async () => {
    const { user, sent } = start();
    await openPanel(user);
    await user.type(box(), 'First line{Shift>}{Enter}{/Shift}second line');
    expect(sent).toEqual([]);
    expect(box()).toHaveValue('First line\nsecond line');
    await user.keyboard('{Enter}');
    await talk().findByText('Two deals close this month.');
    expect(sent[0]).toEqual([{ role: 'user', content: 'First line\nsecond line' }]);
    expect(box()).toHaveValue('');
  });

  it('keeps the conversation across pages, and remembers it in the next question', async () => {
    const { user, sent } = start({ replies: [answer('First answer.'), answer('Second answer.')] });
    await openPanel(user);
    await ask(user, 'First question');
    await talk().findByText('First answer.');

    await user.click(
      within(screen.getByRole('navigation', { name: 'Sections' })).getByRole('link', {
        name: 'Deals',
      }),
    );
    await screen.findByRole('heading', { name: 'Deals', level: 1 });
    expect(talk().getByText('First answer.')).toBeVisible();

    await ask(user, 'Second question');
    await talk().findByText('Second answer.');
    expect(sent[1]).toEqual([
      { role: 'user', content: 'First question' },
      { role: 'assistant', content: 'First answer.' },
      { role: 'user', content: 'Second question' },
    ]);
  });

  it('starts afresh on New conversation', async () => {
    const { user, sent } = start({ replies: [answer('First answer.'), answer('Fresh answer.')] });
    await openPanel(user);
    await ask(user, 'First question');
    await talk().findByText('First answer.');
    await user.click(within(panel()).getByRole('button', { name: 'New conversation' }));
    expect(talk().queryByText('First answer.')).toBeNull();
    expect(within(panel()).getByRole('button', { name: EXAMPLE_QUESTIONS[0] })).toBeVisible();

    await ask(user, 'Again');
    await talk().findByText('Fresh answer.');
    expect(sent[1]).toEqual([{ role: 'user', content: 'Again' }]);
  });

  it('forgets the conversation on signing out', async () => {
    const { user } = start({
      routes: {
        [`POST ${TEST_AUTH_URL}/logout`]: { status: 204 },
        [`POST ${TEST_AUTH_URL}/token`]: { body: aSession('fresh-token') },
      },
    });
    await openPanel(user);
    await ask(user, 'Which deals close this month?');
    await talk().findByText('Two deals close this month.');

    await user.click(await screen.findByRole('button', { name: 'Account menu, Alex Tester' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Sign out' }));
    await user.type(await screen.findByLabelText('Email'), 'alex@tester.example');
    await user.type(screen.getByLabelText('Password'), 'secret');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    await openPanel(user);
    expect(talk().queryByText('Two deals close this month.')).toBeNull();
  });

  it.each([
    [429, 'The Copilot has reached its limit of requests a minute. Try again in a minute.'],
    [429, "The Copilot has reached today's limit of requests. It can be used again tomorrow."],
    [
      429,
      "The Copilot has reached its limit of free requests. Try again in a minute, or tomorrow if today's limit is used up.",
    ],
    [
      502,
      "The Copilot's OpenRouter key isn't working. Whoever runs Accountable needs to check it.",
    ],
    [502, "The Copilot isn't answering right now. Try again."],
    [503, NOT_SET_UP],
  ])('shows a %i as its message, with an alert icon, announced', async (status, message) => {
    const { user } = start({ replies: [{ status, body: { detail: message } }] });
    await openPanel(user);
    await ask(user, 'Hello');
    const shown = await within(panel()).findAllByText(message);
    expect(shown[0].closest('.copilot-entry--error')).not.toBeNull();
    expect(screen.queryByRole('alert', { name: /reach Accountable/ })).toBeNull();
    expect(panel().querySelector('[aria-live="polite"]')).toHaveTextContent(message);
  });

  it('says a conversation is too long when the server refuses it', async () => {
    const { user } = start({
      replies: [
        {
          status: 422,
          body: { detail: 'Check the highlighted fields', errors: { messages: TOO_LONG } },
        },
      ],
    });
    await openPanel(user);
    await ask(user, 'Hello');
    expect(await within(panel()).findAllByText(TOO_LONG)).not.toHaveLength(0);
  });

  it(`says so after 8 steps`, async () => {
    const lookup: TurnReply = {
      kind: 'tools',
      text: '',
      calls: [{ id: 'c', name: 'find_deals', arguments: '{}' }],
    };
    const { user, sent } = start({ replies: [lookup] });
    await openPanel(user);
    await ask(user, 'Loop');
    expect(
      await within(panel()).findAllByText(TOO_MANY_STEPS, {}, { timeout: 3000 }),
    ).not.toHaveLength(0);
    expect(sent).toHaveLength(8);
  });

  it("says it isn't set up as soon as it opens, with the box turned off", async () => {
    const { user, sent } = start({ status: { configured: false, model: 'openrouter/free' } });
    await openPanel(user);
    expect(within(panel()).getAllByText(NOT_SET_UP)).not.toHaveLength(0);
    expect(box()).toBeDisabled();
    expect(screen.getByRole('button', { name: EXAMPLE_QUESTIONS[0] })).toBeDisabled();
    expect(sent).toEqual([]);
  });

  it('shows each tool as a line, and "Working…" with Stop while it works', async () => {
    const { user } = start({
      replies: [
        {
          kind: 'tools',
          text: '',
          calls: [{ id: 'c', name: 'find_deals', arguments: '{"late": true}' }],
        },
        answer('None are late.'),
      ],
    });
    await openPanel(user);
    const release = holdRequests('/api/deals');
    await ask(user, 'Which deals are running late?');
    expect(await talk().findByText('Finding deals running late…')).toBeVisible();
    expect(talk().getByText('Working…')).toBeVisible();
    expect(within(panel()).getByRole('button', { name: 'Stop' })).toBeInTheDocument();
    expect(panel().querySelector('[aria-live="polite"]')).toHaveTextContent(
      'Finding deals running late…',
    );

    release();
    expect(await talk().findByText('Found 0 deals running late')).toBeVisible();
    await talk().findByText('None are late.');
    expect(talk().queryByText('Working…')).toBeNull();
    expect(within(panel()).getByRole('button', { name: 'Send' })).toBeInTheDocument();
  });

  it('stops where it is on Stop', async () => {
    const { user, sent } = start({ replies: [answer('Too late.')] });
    await openPanel(user);
    holdRequests('/api/copilot/turn');
    await ask(user, 'Hello');
    expect(await talk().findByText('Working…')).toBeVisible();
    await user.click(within(panel()).getByRole('button', { name: 'Stop' }));
    await vi.waitFor(() => expect(talk().queryByText('Working…')).toBeNull());
    expect(talk().queryByText('Too late.')).toBeNull();
    expect(panel().querySelector('.copilot-entry--error')).toBeNull();
    expect(sent).toEqual([]);
  });

  it('confirms a change, then fetches the loaded pages again', async () => {
    const { user, requests } = start({
      replies: [moveToWon, answer('Done: Fleet tracking is now Won.')],
      routes: { 'POST /api/deals/100/move': { body: aDeal({ stage: 'won' }) } },
    });
    await screen.findByRole('table', { name: 'Organizations' });
    await openPanel(user);
    await ask(user, 'Move Fleet tracking to Won');
    const card = await within(panel()).findByRole('region', { name: 'Make this change?' });
    expect(card).toHaveTextContent('Move Fleet tracking from Proposal to Won');
    expect(panel().querySelector('[aria-live="polite"]')).toHaveTextContent('Make this change?');
    const before = requests.filter((r) => r.path === '/api/organizations').length;

    await user.click(within(card).getByRole('button', { name: 'Make this change' }));
    expect(await within(card).findByText('Done: 1 change made.')).toBeVisible();
    await talk().findByText('Done: Fleet tracking is now Won.');
    expect(requests.filter((r) => r.path === '/api/deals/100/move')).toHaveLength(1);
    await vi.waitFor(() =>
      expect(requests.filter((r) => r.path === '/api/organizations').length).toBeGreaterThan(
        before,
      ),
    );
  });

  it('counts a new message while changes wait as Cancel', async () => {
    const { user, requests, sent } = start({
      replies: [moveToWon, answer('Something else.')],
    });
    await openPanel(user);
    await ask(user, 'Move Fleet tracking to Won');
    const card = await within(panel()).findByRole('region', { name: 'Make this change?' });
    await ask(user, 'Actually, something else');
    expect(await within(card).findByText('Cancelled. Nothing was changed.')).toBeVisible();
    await talk().findByText('Something else.');
    expect(requests.filter((r) => r.path.endsWith('/move'))).toEqual([]);
    expect(sent[1].slice(-2)).toEqual([
      { role: 'tool', tool_call_id: 'call_1', content: JSON.stringify({ status: 'cancelled' }) },
      { role: 'user', content: 'Actually, something else' },
    ]);
  });
});
