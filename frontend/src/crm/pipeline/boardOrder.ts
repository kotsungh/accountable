/**
 * The board's order while a card is dragged: which deal ids are in each column, and where a
 * drop or an arrow key puts a card. Pure functions, so the drag code stays small.
 */

import {
  KeyboardCode,
  type DroppableContainer,
  type Over,
  type UniqueIdentifier,
} from '@dnd-kit/core';
import { arrayMove } from '@dnd-kit/sortable';
import { BOARD_ORDER } from '../rules';
import type { Pipeline, Stage } from '../types';

export type Order = Record<Stage, number[]>;

export const isColumn = (id: UniqueIdentifier): id is string =>
  typeof id === 'string' && id.startsWith('column:');
export const stageOfColumn = (id: string) => id.slice('column:'.length) as Stage;

export function orderOf(board: Pipeline): Order {
  return Object.fromEntries(board.columns.map((c) => [c.stage, c.deals.map((d) => d.id)])) as Order;
}

export type Rect = { top: number; height: number };

/** The order with a card moved into another column, just above or below the card it's over. */
export function moveAcross(
  items: Order,
  id: number,
  from: Stage,
  to: Stage,
  overId: UniqueIdentifier,
  translated: Rect | null,
  overRect: Rect,
): Order {
  const target = items[to].filter((x) => x !== id);
  let index = target.length;
  if (!isColumn(overId)) {
    const overIndex = target.indexOf(overId as number);
    const below = translated !== null && translated.top > overRect.top + overRect.height / 2;
    if (overIndex >= 0) index = overIndex + (below ? 1 : 0);
  }
  return {
    ...items,
    [from]: items[from].filter((x) => x !== id),
    [to]: [...target.slice(0, index), id, ...target.slice(index)],
  };
}

/**
 * The order after a drop on `over`, and the card's final stage. If the pointer reached a column
 * the draft hasn't caught up with, the card goes there now. Within a column, it takes the place
 * of the card it's over.
 */
export function orderAfterDrop(
  order: Order,
  id: number,
  stage: Stage,
  overStage: Stage | null,
  over: Over,
  translated: Rect | null,
): { order: Order; stage: Stage } {
  if (overStage && overStage !== stage) {
    return {
      order: moveAcross(order, id, stage, overStage, over.id, translated, over.rect),
      stage: overStage,
    };
  }
  if (overStage !== stage || isColumn(over.id)) return { order, stage };
  const from = order[stage].indexOf(id);
  const to = order[stage].indexOf(over.id as number);
  if (from < 0 || to < 0 || from === to) return { order, stage };
  return { order: { ...order, [stage]: arrayMove(order[stage], from, to) }, stage };
}

export const ARROW_KEYS: string[] = [
  KeyboardCode.Down,
  KeyboardCode.Up,
  KeyboardCode.Left,
  KeyboardCode.Right,
];

const isHorizontal = (code: string) => code === KeyboardCode.Left || code === KeyboardCode.Right;

/** The column an arrow key moves a card to: the next one for left and right, or its own. */
export function stageForKey(code: string, current: Stage): Stage | null {
  if (!isHorizontal(code)) return current;
  const next = BOARD_ORDER.indexOf(current) + (code === KeyboardCode.Right ? 1 : -1);
  return next >= 0 && next < BOARD_ORDER.length ? BOARD_ORDER[next] : null;
}

/**
 * Whether an arrow key can move the active card to `entry`: the cards above or below it for up
 * and down, any card in the next column for left and right, or that column if it's empty.
 */
export function isKeyboardTarget(
  entry: DroppableContainer,
  entryTop: number,
  {
    code,
    activeId,
    activeTop,
    targetStage,
    targetIds,
  }: {
    code: string;
    activeId: UniqueIdentifier;
    activeTop: number;
    targetStage: Stage;
    targetIds: number[];
  },
): boolean {
  if (isColumn(entry.id)) {
    const isEmpty = targetIds.every((id) => id === activeId);
    return isHorizontal(code) && stageOfColumn(entry.id) === targetStage && isEmpty;
  }
  if (!targetIds.includes(entry.id as number) || entry.id === activeId) return false;
  if (code === KeyboardCode.Down) return entryTop > activeTop;
  if (code === KeyboardCode.Up) return entryTop < activeTop;
  return true;
}
