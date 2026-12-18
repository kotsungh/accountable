import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MoveMenu } from './MoveMenu';
import type { Stage } from '../types';

async function openMenu(stage: Stage, index: number, count: number) {
  const onMove = vi.fn();
  render(
    <MoveMenu dealName="Store rollout" stage={stage} index={index} count={count} onMove={onMove} />,
  );
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: 'Move Store rollout' }));
  await screen.findByRole('menu');
  return { user, onMove };
}

const items = () => screen.getAllByRole('menuitem');

describe('MoveMenu', () => {
  it("lists every stage but the card's own", async () => {
    await openMenu('negotiation', 1, 3);
    expect(items().map((i) => i.textContent)).toEqual([
      'Move to New',
      'Move to Qualified',
      'Move to Proposal',
      'Move to Won',
      'Move to Lost',
      'Move up',
      'Move down',
    ]);
  });

  it('makes "Move up" unavailable at the top', async () => {
    await openMenu('new', 0, 3);
    expect(screen.getByRole('menuitem', { name: 'Move up' })).toHaveAttribute('data-disabled');
    expect(screen.getByRole('menuitem', { name: 'Move down' })).not.toHaveAttribute(
      'data-disabled',
    );
  });

  it('makes "Move down" unavailable at the bottom', async () => {
    await openMenu('new', 2, 3);
    expect(screen.getByRole('menuitem', { name: 'Move down' })).toHaveAttribute('data-disabled');
    expect(screen.getByRole('menuitem', { name: 'Move up' })).not.toHaveAttribute('data-disabled');
  });

  it('makes both unavailable for the only card in a column', async () => {
    await openMenu('won', 0, 1);
    expect(screen.getByRole('menuitem', { name: 'Move up' })).toHaveAttribute('data-disabled');
    expect(screen.getByRole('menuitem', { name: 'Move down' })).toHaveAttribute('data-disabled');
  });

  it('moves to the top of another stage, or one place up or down', async () => {
    const first = await openMenu('proposal', 1, 3);
    await first.user.click(screen.getByRole('menuitem', { name: 'Move to Won' }));
    expect(first.onMove).toHaveBeenCalledWith({ stage: 'won', index: null });
  });

  it('moves one place down', async () => {
    const { user, onMove } = await openMenu('proposal', 1, 3);
    await user.click(screen.getByRole('menuitem', { name: 'Move down' }));
    expect(onMove).toHaveBeenCalledWith({ stage: 'proposal', index: 2 });
  });
});
