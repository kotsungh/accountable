import { KeyboardCode, type DroppableContainer, type Over } from '@dnd-kit/core';
import { aDeal, aPipeline } from '../../test/fixtures';
import {
  isKeyboardTarget,
  moveAcross,
  orderAfterDrop,
  orderOf,
  stageForKey,
  type Order,
} from './boardOrder';

const order: Order = {
  new: [1, 2],
  qualified: [3],
  proposal: [],
  negotiation: [],
  won: [],
  lost: [],
};

const over = (id: number | string, top = 100): Over =>
  ({ id, rect: { top, height: 40 } }) as unknown as Over;

describe('orderOf', () => {
  it("lists each column's deal ids in board order", () => {
    const board = aPipeline([aDeal({ id: 5, stage: 'won' }), aDeal({ id: 6, stage: 'new' })]);
    expect(orderOf(board)).toMatchObject({ new: [6], won: [5], lost: [] });
  });
});

describe('moveAcross', () => {
  it('puts the card above the card it is over, or below once past its middle', () => {
    expect(
      moveAcross(order, 1, 'new', 'qualified', 3, { top: 90, height: 40 }, over(3).rect),
    ).toMatchObject({ new: [2], qualified: [1, 3] });
    expect(
      moveAcross(order, 1, 'new', 'qualified', 3, { top: 130, height: 40 }, over(3).rect),
    ).toMatchObject({ new: [2], qualified: [3, 1] });
  });

  it('puts the card at the bottom when it is over the column itself', () => {
    expect(
      moveAcross(order, 1, 'new', 'qualified', 'column:qualified', null, over(0).rect),
    ).toMatchObject({ qualified: [3, 1] });
  });
});

describe('orderAfterDrop', () => {
  it('moves the card to a column the draft has not caught up with', () => {
    const dropped = orderAfterDrop(order, 1, 'new', 'proposal', over('column:proposal'), null);
    expect(dropped.stage).toBe('proposal');
    expect(dropped.order).toMatchObject({ new: [2], proposal: [1] });
  });

  it('takes the place of the card it is dropped on in its own column', () => {
    const dropped = orderAfterDrop(order, 1, 'new', 'new', over(2), null);
    expect(dropped).toEqual({ order: { ...order, new: [2, 1] }, stage: 'new' });
  });

  it('leaves the order as it is when dropped on itself, its column or nowhere known', () => {
    expect(orderAfterDrop(order, 1, 'new', 'new', over(1), null).order).toBe(order);
    expect(orderAfterDrop(order, 1, 'new', 'new', over('column:new'), null).order).toBe(order);
    expect(orderAfterDrop(order, 1, 'new', null, over(99), null).order).toBe(order);
  });
});

describe('stageForKey', () => {
  it('keeps the column for up and down, and moves one column for left and right', () => {
    expect(stageForKey(KeyboardCode.Down, 'qualified')).toBe('qualified');
    expect(stageForKey(KeyboardCode.Right, 'qualified')).toBe('proposal');
    expect(stageForKey(KeyboardCode.Left, 'qualified')).toBe('new');
  });

  it('goes nowhere past the first or last column', () => {
    expect(stageForKey(KeyboardCode.Left, 'new')).toBeNull();
    expect(stageForKey(KeyboardCode.Right, 'lost')).toBeNull();
  });
});

describe('isKeyboardTarget', () => {
  const entry = (id: number | string) => ({ id }) as DroppableContainer;
  const moving = (code: string, targetStage: 'new' | 'qualified' | 'proposal') => ({
    code,
    activeId: 1,
    activeTop: 100,
    targetStage,
    targetIds: order[targetStage],
  });

  it('targets the cards below for down and above for up, never the card itself', () => {
    expect(isKeyboardTarget(entry(2), 150, moving(KeyboardCode.Down, 'new'))).toBe(true);
    expect(isKeyboardTarget(entry(2), 50, moving(KeyboardCode.Down, 'new'))).toBe(false);
    expect(isKeyboardTarget(entry(2), 50, moving(KeyboardCode.Up, 'new'))).toBe(true);
    expect(isKeyboardTarget(entry(1), 150, moving(KeyboardCode.Down, 'new'))).toBe(false);
  });

  it('targets any card in the next column, or the column itself when it is empty', () => {
    expect(isKeyboardTarget(entry(3), 0, moving(KeyboardCode.Right, 'qualified'))).toBe(true);
    expect(isKeyboardTarget(entry(2), 0, moving(KeyboardCode.Right, 'qualified'))).toBe(false);
    expect(
      isKeyboardTarget(entry('column:proposal'), 0, moving(KeyboardCode.Right, 'proposal')),
    ).toBe(true);
    expect(
      isKeyboardTarget(entry('column:qualified'), 0, moving(KeyboardCode.Right, 'qualified')),
    ).toBe(false);
    expect(isKeyboardTarget(entry('column:new'), 0, moving(KeyboardCode.Down, 'new'))).toBe(false);
  });
});
