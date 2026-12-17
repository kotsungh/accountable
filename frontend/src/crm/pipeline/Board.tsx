import {
  closestCenter,
  closestCorners,
  DndContext,
  DragOverlay,
  getFirstCollision,
  KeyboardCode,
  KeyboardSensor,
  MeasuringStrategy,
  PointerSensor,
  pointerWithin,
  rectIntersection,
  useSensor,
  useSensors,
  type Announcements,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type DroppableContainer,
  type KeyboardCoordinateGetter,
  type UniqueIdentifier,
} from '@dnd-kit/core';
import { arrayMove } from '@dnd-kit/sortable';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BOARD_ORDER } from '../rules';
import type { Deal, Pipeline, Stage } from '../types';
import { announcements, SCREEN_READER_INSTRUCTIONS, type Place } from './announcements';
import { CardBody } from './DealCard';
import { Column, columnId } from './Column';
import type { MoveChoice } from './MoveMenu';

type Order = Record<Stage, number[]>;

const isColumn = (id: UniqueIdentifier): id is string => typeof id === 'string' && id.startsWith('column:');
const stageOfColumn = (id: string) => id.slice('column:'.length) as Stage;

function orderOf(board: Pipeline): Order {
  return Object.fromEntries(board.columns.map((c) => [c.stage, c.deals.map((d) => d.id)])) as Order;
}

type Rect = { top: number; height: number };

/** The order with a card moved into another column, just above or below the card it's over. */
function moveAcross(items: Order, id: number, from: Stage, to: Stage, overId: UniqueIdentifier, translated: Rect | null, overRect: Rect): Order {
  const target = items[to].filter((x) => x !== id);
  let index = target.length;
  if (!isColumn(overId)) {
    const overIndex = target.indexOf(overId as number);
    const below = translated !== null && translated.top > overRect.top + overRect.height / 2;
    if (overIndex >= 0) index = overIndex + (below ? 1 : 0);
  }
  return { ...items, [from]: items[from].filter((x) => x !== id), [to]: [...target.slice(0, index), id, ...target.slice(index)] };
}

type Props = {
  board: Pipeline;
  /** A card was dropped somewhere new: `index` is its final place in the column. */
  onMove: (deal: Deal, stage: Stage, index: number) => void;
  onMenuMove: (deal: Deal, choice: MoveChoice) => void;
  onAdd: (stage: Stage) => void;
  onOpen: (deal: Deal) => void;
};

/**
 * The board, with dnd-kit's multiple-containers pattern: one sortable list per column. While a
 * card is dragged, a draft of the order moves it between columns. On the drop the page applies
 * the move to the board, with every total, and tells the server.
 */
export function Board({ board, onMove, onMenuMove, onAdd, onOpen }: Props) {
  const baseOrder = useMemo(() => orderOf(board), [board]);
  const [draft, setDraft] = useState<Order | null>(null);
  const order = draft ?? baseOrder;
  const orderRef = useRef(order);
  orderRef.current = order;
  const deals = useMemo(() => new Map(board.columns.flatMap((c) => c.deals.map((d) => [d.id, d] as const))), [board]);
  const [activeId, setActiveId] = useState<number | null>(null);
  const origin = useRef<{ stage: Stage; index: number } | null>(null);
  const lastOverId = useRef<UniqueIdentifier | null>(null);
  const movedToNewColumn = useRef(false);

  const stageOf = useCallback((id: UniqueIdentifier): Stage | null => {
    if (isColumn(id)) return stageOfColumn(id);
    for (const stage of BOARD_ORDER) if (orderRef.current[stage].includes(id as number)) return stage;
    return null;
  }, []);

  const placeOf = useCallback(
    (id: UniqueIdentifier): Place | null => {
      const stage = stageOf(id);
      if (!stage) return null;
      const items = orderRef.current[stage];
      return { stage, index: Math.max(0, items.indexOf(id as number)), count: items.length };
    },
    [stageOf],
  );

  useEffect(() => {
    requestAnimationFrame(() => (movedToNewColumn.current = false));
  }, [draft]);

  /** What's under the pointer, and for a column with cards in it, the nearest card. */
  const collisionDetection: CollisionDetection = useCallback(
    (args) => {
      // The pointer decides for the mouse. Overlap is used only for the keyboard, which has no
      // pointer: for the mouse it would flip between two columns as the card's move resized them.
      const hits = args.pointerCoordinates ? pointerWithin(args) : rectIntersection(args);
      let overId = getFirstCollision(hits, 'id');
      if (overId != null) {
        if (isColumn(overId)) {
          const items = orderRef.current[stageOfColumn(overId)];
          if (items.length > 0) {
            const nearest = closestCenter({
              ...args,
              droppableContainers: args.droppableContainers.filter((c) => c.id !== overId && items.includes(c.id as number)),
            });
            overId = nearest[0]?.id ?? overId;
          }
        }
        lastOverId.current = overId;
        return [{ id: overId }];
      }
      if (movedToNewColumn.current && args.active) lastOverId.current = args.active.id;
      return lastOverId.current != null ? [{ id: lastOverId.current }] : [];
    },
    [],
  );

  /**
   * The keyboard: up and down move within the card's column, left and right to the next column.
   * Targets are cards, or an empty column.
   */
  const coordinateGetter: KeyboardCoordinateGetter = useCallback(
    (event, { context: { active, over, droppableRects, droppableContainers, collisionRect } }) => {
      const directions: string[] = [KeyboardCode.Down, KeyboardCode.Up, KeyboardCode.Left, KeyboardCode.Right];
      if (!directions.includes(event.code)) return undefined;
      event.preventDefault();
      if (!active || !collisionRect) return undefined;
      const currentStage = stageOf(over?.id ?? active.id);
      if (!currentStage) return undefined;
      const horizontal = event.code === KeyboardCode.Left || event.code === KeyboardCode.Right;
      let targetStage = currentStage;
      if (horizontal) {
        const next = BOARD_ORDER.indexOf(currentStage) + (event.code === KeyboardCode.Right ? 1 : -1);
        if (next < 0 || next >= BOARD_ORDER.length) return undefined;
        targetStage = BOARD_ORDER[next];
      }
      const targetItems = orderRef.current[targetStage].filter((id) => id !== active.id);
      const candidates: DroppableContainer[] = [];
      droppableContainers.getEnabled().forEach((entry) => {
        const rect = droppableRects.get(entry.id);
        if (!rect) return;
        if (isColumn(entry.id)) {
          if (horizontal && stageOfColumn(entry.id) === targetStage && targetItems.length === 0) candidates.push(entry);
          return;
        }
        if (!orderRef.current[targetStage].includes(entry.id as number) || entry.id === active.id) return;
        if (event.code === KeyboardCode.Down && rect.top > collisionRect.top) candidates.push(entry);
        if (event.code === KeyboardCode.Up && rect.top < collisionRect.top) candidates.push(entry);
        if (horizontal) candidates.push(entry);
      });
      const collisions = closestCorners({ active, collisionRect, droppableRects, droppableContainers: candidates, pointerCoordinates: null });
      const closestId = getFirstCollision(collisions, 'id');
      if (closestId == null) return undefined;
      const target = droppableContainers.get(closestId);
      const rect = target?.rect.current;
      if (!rect) return undefined;
      if (isColumn(closestId)) return { x: rect.left + 8, y: rect.top + 8 };
      return { x: rect.left, y: rect.top };
    },
    [stageOf],
  );

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter,
      // The page scrolls to follow the card. A smooth scroll hasn't moved yet when dnd-kit works
      // out how far the card goes, and the card would stay put.
      scrollBehavior: 'auto',
      keyboardCodes: { start: [KeyboardCode.Space], cancel: [KeyboardCode.Esc], end: [KeyboardCode.Space] },
    }),
  );

  function onDragStart({ active }: DragStartEvent) {
    const stage = stageOf(active.id);
    if (!stage) return;
    origin.current = { stage, index: orderRef.current[stage].indexOf(active.id as number) };
    setActiveId(active.id as number);
    setDraft(baseOrder);
  }

  function onDragOver({ active, over }: DragOverEvent) {
    if (!over) return;
    const from = stageOf(active.id);
    const to = stageOf(over.id);
    if (!from || !to || from === to) return;
    movedToNewColumn.current = true;
    setDraft((current) => moveAcross(current ?? baseOrder, active.id as number, from, to, over.id, active.rect.current.translated, over.rect));
  }

  function onDragEnd({ active, over }: DragEndEvent) {
    const id = active.id as number;
    let stage = stageOf(id);
    const start = origin.current;
    let final = orderRef.current;
    if (over && stage) {
      const overStage = stageOf(over.id);
      if (overStage && overStage !== stage) {
        // The pointer reached a column the draft hasn't caught up with: put the card there now.
        final = moveAcross(final, id, stage, overStage, over.id, active.rect.current.translated, over.rect);
        stage = overStage;
      } else if (overStage === stage && !isColumn(over.id)) {
        const from = final[stage].indexOf(id);
        const to = final[stage].indexOf(over.id as number);
        if (from >= 0 && to >= 0 && from !== to) final = { ...final, [stage]: arrayMove(final[stage], from, to) };
      }
    }
    setDraft(null);
    setActiveId(null);
    origin.current = null;
    if (!over || !stage || !start) return;
    const index = final[stage].indexOf(id);
    const deal = deals.get(id);
    if (deal && (stage !== start.stage || index !== start.index)) onMove(deal, stage, index);
  }

  function onDragCancel() {
    setDraft(null);
    setActiveId(null);
    origin.current = null;
  }

  const announce: Announcements = {
    onDragStart: ({ active }) => {
      const place = placeOf(active.id);
      const deal = deals.get(active.id as number);
      return deal && place ? announcements.pickedUp(deal.name, place) : undefined;
    },
    onDragOver: ({ active, over }) => {
      const deal = deals.get(active.id as number);
      const place = over ? placeOf(active.id) : null;
      return deal && place ? announcements.over(deal.name, place) : undefined;
    },
    onDragEnd: ({ active, over }) => {
      const deal = deals.get(active.id as number);
      const place = placeOf(active.id);
      if (!deal || !place) return undefined;
      return over ? announcements.moved(deal.name, place) : announcements.cancelled(deal.name, place);
    },
    onDragCancel: ({ active }) => {
      const deal = deals.get(active.id as number);
      const start = origin.current;
      return deal && start ? announcements.cancelled(deal.name, { ...start, count: baseOrder[start.stage].length }) : undefined;
    },
  };

  const active = activeId !== null ? deals.get(activeId) : undefined;

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collisionDetection}
      measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
      onDragCancel={onDragCancel}
      accessibility={{ announcements: announce, screenReaderInstructions: { draggable: SCREEN_READER_INSTRUCTIONS } }}
    >
      <div className="board">
        {board.columns.map((column) => {
          const cards = order[column.stage].map((id) => deals.get(id)).filter((d): d is Deal => d !== undefined);
          return (
            <Column
              key={column.stage}
              stage={column.stage}
              deals={cards}
              figures={column}
              onAdd={onAdd}
              onOpen={onOpen}
              onMenuMove={onMenuMove}
            />
          );
        })}
      </div>
      <DragOverlay>
        {active ? (
          <div className="card card--overlay">
            <CardBody deal={active} />
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}

export { columnId };
