import { screen, waitFor, within } from '@testing-library/react';
import { aDeal, aPipeline } from '../../test/fixtures';
import { fakeServer, renderApp, type FakeReply } from '../../test/render';
import type { Deal, Stage } from '../types';

const fleet = aDeal();
const renewal = aDeal({
  id: 101,
  name: 'Support renewal',
  stage: 'proposal',
  position: 1,
  is_late: true,
  contact_id: null,
  contact_name: null,
});
const pilot = aDeal({ id: 102, name: 'Scanner pilot', stage: 'new', probability: 10 });
const won = aDeal({ id: 103, name: 'Depot licences', stage: 'won', probability: 100 });

type MoveBody = { stage: Stage; index: number; lost_reason: string | null };

/** A server whose pipeline follows the moves it accepts, unless `refuse` says otherwise. */
function pipelineServer({ refuse }: { refuse?: FakeReply } = {}) {
  let deals: Deal[] = [fleet, renewal, pilot, won];
  return fakeServer({
    'GET /api/pipeline': () => ({ body: aPipeline(deals) }),
    'GET /api/deals/100': { body: fleet },
    'GET /api/deals/100/timeline': { body: [] },
    'GET /api/organizations': { body: [] },
    'GET /api/contacts': { body: [] },
    'POST /api/deals/100/move': ({ body }) => {
      if (refuse) return refuse;
      const { stage, index, lost_reason } = body as MoveBody;
      const moved = { ...fleet, stage, lost_reason };
      const others = deals.filter((d) => d.id !== fleet.id);
      const inStage = others.filter((d) => d.stage === stage);
      deals = [...inStage.slice(0, index), moved, ...inStage.slice(index)].concat(
        others.filter((d) => d.stage !== stage),
      );
      return { body: moved };
    },
  });
}

const column = (stage: string) => screen.getByRole('region', { name: new RegExp(`^${stage}`) });
const cardsIn = (stage: string) =>
  [...column(stage).querySelectorAll('[aria-roledescription="deal card"]')].map(
    (card) => card.getAttribute('aria-label')!.split(',')[0],
  );

async function moveWithMenu(user: ReturnType<typeof renderApp>['user'], item: string) {
  await user.click(screen.getByRole('button', { name: 'Move Fleet tracking' }));
  await user.click(await screen.findByRole('menuitem', { name: item }));
}

describe('the pipeline', () => {
  it('shows a column for each stage, with its cards and figures', async () => {
    pipelineServer();
    renderApp('/pipeline');
    await screen.findByRole('region', { name: /^New/ });
    expect(cardsIn('Proposal')).toEqual(['Fleet tracking', 'Support renewal']);
    expect(cardsIn('Won')).toEqual(['Depot licences']);
    expect(within(column('Negotiation')).getByText('No deals')).toBeInTheDocument();
    expect(within(column('Proposal')).getByLabelText('2 deals')).toBeInTheDocument();
    expect(within(column('Won')).getByRole('link', { name: 'All in Deals' })).toBeInTheDocument();
    const summary = screen.getByRole('region', { name: 'Open pipeline' });
    expect(summary).toHaveTextContent('Running late');
    expect(screen.getByRole('button', { name: /^Support renewal/ })).toHaveAccessibleName(/late/);
  });

  it('moves a card with its menu, at once, then saves the move', async () => {
    const { requests } = pipelineServer();
    const { user } = renderApp('/pipeline');
    await screen.findByRole('region', { name: /^New/ });
    await moveWithMenu(user, 'Move to Negotiation');
    await waitFor(() => expect(cardsIn('Negotiation')).toEqual(['Fleet tracking']));
    expect(cardsIn('Proposal')).toEqual(['Support renewal']);
    await waitFor(() =>
      expect(requests.find((r) => r.method === 'POST')?.body).toEqual({
        stage: 'negotiation',
        index: 0,
        lost_reason: null,
      }),
    );
    expect(
      await screen.findByText('Moved Fleet tracking to Negotiation, position 1 of 1.'),
    ).toBeInTheDocument();
  });

  it('moves a card down its column', async () => {
    const { requests } = pipelineServer();
    const { user } = renderApp('/pipeline');
    await screen.findByRole('region', { name: /^New/ });
    await moveWithMenu(user, 'Move down');
    await waitFor(() => expect(cardsIn('Proposal')).toEqual(['Support renewal', 'Fleet tracking']));
    await waitFor(() =>
      expect(requests.find((r) => r.method === 'POST')?.body).toMatchObject({
        stage: 'proposal',
        index: 1,
      }),
    );
  });

  it('asks why a deal was lost, then saves the move with the reason', async () => {
    const { requests } = pipelineServer();
    const { user } = renderApp('/pipeline');
    await screen.findByRole('region', { name: /^New/ });
    await moveWithMenu(user, 'Move to Lost');
    const dialog = await screen.findByRole('dialog', { name: 'Why was this deal lost?' });
    expect(requests.some((r) => r.method === 'POST')).toBe(false);
    await user.type(within(dialog).getByLabelText('Reason'), 'Budget cut');
    await user.click(within(dialog).getByRole('button', { name: 'Save reason' }));
    await waitFor(() =>
      expect(requests.find((r) => r.method === 'POST')?.body).toMatchObject({
        stage: 'lost',
        lost_reason: 'Budget cut',
      }),
    );
    expect(await within(column('Lost')).findByText('Budget cut')).toBeInTheDocument();
  });

  it('puts a refused move back and says why', async () => {
    pipelineServer({ refuse: { status: 409, body: { detail: 'The deal has changed.' } } });
    const { user } = renderApp('/pipeline');
    await screen.findByRole('region', { name: /^New/ });
    await moveWithMenu(user, 'Move to Won');
    expect(
      await screen.findByText("Fleet tracking couldn't be moved. The deal has changed."),
    ).toBeInTheDocument();
    await waitFor(() => expect(cardsIn('Proposal')).toContain('Fleet tracking'));
    expect(cardsIn('Won')).toEqual(['Depot licences']);
  });

  it('announces a card picked up from the keyboard, and put back with Escape', async () => {
    const { requests } = pipelineServer();
    const { user } = renderApp('/pipeline');
    await screen.findByRole('region', { name: /^New/ });
    screen.getByRole('button', { name: /^Scanner pilot/ }).focus();
    await user.keyboard(' ');
    expect(
      await screen.findByText('Picked up Scanner pilot, in New, position 1 of 1.'),
    ).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(
      await screen.findByText('Put Scanner pilot back in New, position 1 of 1.'),
    ).toBeInTheDocument();
    expect(cardsIn('New')).toEqual(['Scanner pilot']);
    expect(requests.some((r) => r.method === 'POST')).toBe(false);
  });

  it("opens a deal's page with Enter", async () => {
    pipelineServer();
    const { user } = renderApp('/pipeline');
    await screen.findByRole('region', { name: /^New/ });
    screen.getByRole('button', { name: /^Fleet tracking/ }).focus();
    await user.keyboard('{Enter}');
    expect(await screen.findByRole('heading', { name: 'Fleet tracking' })).toBeInTheDocument();
  });

  it("adds a deal at a column's stage", async () => {
    pipelineServer();
    const { user } = renderApp('/pipeline');
    await screen.findByRole('region', { name: /^New/ });
    await user.click(screen.getByRole('button', { name: 'Add deal at Negotiation' }));
    const dialog = await screen.findByRole('dialog', { name: 'New deal' });
    expect(await within(dialog).findByLabelText('Stage')).toHaveValue('negotiation');
  });
});

describe('a long column', () => {
  const newDeals = Array.from({ length: 30 }, (_, i) =>
    aDeal({ id: 200 + i, name: `Deal ${i + 1}`, stage: 'new', position: i }),
  );

  /** A server that takes one move: Deal 25 down a place. */
  function longColumnServer() {
    let deals = newDeals;
    return fakeServer({
      'GET /api/pipeline': () => ({ body: aPipeline(deals) }),
      'POST /api/deals/224/move': () => {
        deals = [...newDeals.slice(0, 24), newDeals[25], newDeals[24], ...newDeals.slice(26)];
        return { body: newDeals[24] };
      },
    });
  }

  it('shows its first 25 cards, then the rest on request, focusing the first new one', async () => {
    longColumnServer();
    const { user } = renderApp('/pipeline');
    await screen.findByRole('region', { name: /^New/ });
    expect(cardsIn('New')).toHaveLength(25);
    expect(within(column('New')).getByLabelText('30 deals')).toBeInTheDocument();
    await user.click(within(column('New')).getByRole('button', { name: 'Show 5 more of 5' }));
    expect(cardsIn('New')).toHaveLength(30);
    expect(within(column('New')).queryByRole('button', { name: /^Show/ })).toBeNull();
    await waitFor(() => expect(screen.getByRole('button', { name: /^Deal 26,/ })).toHaveFocus());
  });

  it('keeps a card in sight when it moves below the cards shown', async () => {
    longColumnServer();
    const { user } = renderApp('/pipeline');
    await screen.findByRole('region', { name: /^New/ });
    await user.click(screen.getByRole('button', { name: 'Move Deal 25' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Move down' }));
    await waitFor(() => expect(cardsIn('New').slice(-2)).toEqual(['Deal 26', 'Deal 25']));
  });
});
