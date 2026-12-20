import { screen, within } from '@testing-library/react';
import { fakeServer, renderWithApp } from '../test/render';
import { ChangesCard } from './ChangesCard';
import type { ChangesCard as Card } from './conversation';

const move = (name: string, id: number) => [
  'Move ',
  { text: name, href: `/deals/${id}` },
  ' from Proposal to Negotiation',
];

function showCard(card: Partial<Card> = {}) {
  fakeServer({});
  const onDecide = vi.fn();
  const full: Card = {
    kind: 'changes',
    id: 'card-1',
    lines: [move('Acme store rollout', 7)],
    state: 'waiting',
    ...card,
  };
  const result = renderWithApp(<ChangesCard card={full} onDecide={onDecide} />);
  return { ...result, onDecide };
}

describe('ChangesCard', () => {
  it('asks about one change, with the record linking to its page', () => {
    showCard();
    const card = screen.getByRole('region', { name: 'Make this change?' });
    expect(card).toHaveTextContent('Move Acme store rollout from Proposal to Negotiation');
    expect(within(card).getByRole('link', { name: 'Acme store rollout' })).toHaveAttribute(
      'href',
      '/deals/7',
    );
    expect(within(card).getByRole('button', { name: 'Make this change' })).toBeInTheDocument();
    expect(within(card).getByRole('button', { name: 'Cancel' })).toBeInTheDocument();
  });

  it('asks about several changes, and puts focus on its first button', () => {
    showCard({ lines: [move('A', 1), move('B', 2), move('C', 3)] });
    expect(screen.getByRole('heading', { name: 'Make these 3 changes?' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Make 3 changes' })).toHaveFocus();
  });

  it('tells which button was chosen', async () => {
    const { user, onDecide } = showCard();
    await user.click(screen.getByRole('button', { name: 'Make this change' }));
    expect(onDecide).toHaveBeenCalledWith('confirm');
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onDecide).toHaveBeenCalledWith('cancel');
  });

  it('says every change was made, with no buttons left', () => {
    showCard({
      lines: [move('A', 1), move('B', 2), move('C', 3)],
      state: 'confirmed',
      outcomes: [{ status: 'made' }, { status: 'made' }, { status: 'made' }],
    });
    expect(screen.getByText('Done: 3 changes made.')).toBeInTheDocument();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('says which were made and why the next was not', () => {
    showCard({
      lines: [move('A', 1), move('B', 2), move('C', 3)],
      state: 'confirmed',
      outcomes: [
        { status: 'made' },
        { status: 'refused', reason: "That deal doesn't exist." },
        { status: 'not made' },
      ],
    });
    expect(
      screen.getByText("1 change was made. The next wasn't made: That deal doesn't exist."),
    ).toBeInTheDocument();
    const items = screen.getAllByRole('listitem').map((li) => li.textContent);
    expect(items).toEqual([
      'Made: Move A from Proposal to Negotiation',
      'Refused: Move B from Proposal to Negotiation',
      'Not made: Move C from Proposal to Negotiation',
    ]);
  });

  it('says nothing was changed on Cancel', () => {
    showCard({ state: 'cancelled' });
    expect(screen.getByText('Cancelled. Nothing was changed.')).toBeInTheDocument();
    expect(screen.queryByRole('button')).toBeNull();
  });
});
