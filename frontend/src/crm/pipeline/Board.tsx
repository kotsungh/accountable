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
  type KeyboardCoordinateGetter,
  type UniqueIdentifier,
} from '@dnd-kit/core';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { BOARD_ORDER } from '../rules';
import type { Deal, Pipeline, Stage } from '../types';
import { announcements, SCREEN_READER_INSTRUCTIONS, type Place } from './announcements';
import { CardBody } from './DealCard';
import { Column, columnId } from './Column';
import { useColumnPaging } from './columnPaging';
import type { MoveChoice } from './MoveMenu';
import {
  ARROW_KEYS,
  isColumn,
  isKeyboardTarget,
  moveAcross,
  orderAfterDrop,
  orderOf,
  stageForKey,
  stageOfColumn,
  type Order,
} from './boardOrder';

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
  // The order for dnd-kit's callbacks, which keep the functions they started a drag with. The
  // handlers update it with the draft. Between drags it follows the board.
  const orderRef = useRef(baseOrder);
  useLayoutEffect(() => {
    if (draft === null) orderRef.current = baseOrder;
  }, [baseOrder, draft]);
  const changeDraft = useCallback(
    (next: Order | null) => {
      orderRef.current = next ?? baseOrder;
      setDraft(next);
    },
    [baseOrder],
  );
  const deals = useMemo(
    () => new Map(board.columns.flatMap((c) => c.deals.map((d) => [d.id, d] as const))),
    [board],
  );
  const [activeId, setActiveId] = useState<number | null>(null);
  const { visibleIds, showUpTo, showMore } = useColumnPaging();
  const origin = useRef<{ stage: Stage; index: number } | null>(null);
  const lastOverId = useRef<UniqueIdentifier | null>(null);
  const movedToNewColumn = useRef(false);

  const stageOf = useCallback((id: UniqueIdentifier): Stage | null => {
    if (isColumn(id)) return stageOfColumn(id);
    for (const stage of BOARD_ORDER)
      if (orderRef.current[stage].includes(id as number)) return stage;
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
  const collisionDetection: CollisionDetection = useCallback((args) => {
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
            droppableContainers: args.droppableContainers.filter(
              (c) => c.id !== overId && items.includes(c.id as number),
            ),
          });
          overId = nearest[0]?.id ?? overId;
        }
      }
      lastOverId.current = overId;
      return [{ id: overId }];
    }
    if (movedToNewColumn.current && args.active) lastOverId.current = args.active.id;
    return lastOverId.current != null ? [{ id: lastOverId.current }] : [];
  }, []);

  /**
   * The keyboard: up and down move within the card's column, left and right to the next column.
   * Targets are cards, or an empty column.
   */
  const coordinateGetter: KeyboardCoordinateGetter = useCallback(
    (event, { context: { active, over, droppableRects, droppableContainers, collisionRect } }) => {
      if (!ARROW_KEYS.includes(event.code)) return undefined;
      event.preventDefault();
      if (!active || !collisionRect) return undefined;
      const currentStage = stageOf(over?.id ?? active.id);
      const targetStage = currentStage && stageForKey(event.code, currentStage);
      if (!targetStage) return undefined;
      const target = {
        code: event.code,
        activeId: active.id,
        activeTop: collisionRect.top,
        targetStage,
        targetIds: orderRef.current[targetStage],
      };
      const candidates = droppableContainers.getEnabled().filter((entry) => {
        const rect = droppableRects.get(entry.id);
        return rect !== undefined && isKeyboardTarget(entry, rect.top, target);
      });
      const collisions = closestCorners({
        active,
        collisionRect,
        droppableRects,
        droppableContainers: candidates,
        pointerCoordinates: null,
      });
      const closestId = getFirstCollision(collisions, 'id');
      if (closestId == null) return undefined;
      const rect = droppableContainers.get(closestId)?.rect.current;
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
      keyboardCodes: {
        start: [KeyboardCode.Space],
        cancel: [KeyboardCode.Esc],
        end: [KeyboardCode.Space],
      },
    }),
  );

  function onDragStart({ active }: DragStartEvent) {
    const stage = stageOf(active.id);
    if (!stage) return;
    origin.current = { stage, index: orderRef.current[stage].indexOf(active.id as number) };
    setActiveId(active.id as number);
    changeDraft(baseOrder);
  }

  function onDragOver({ active, over }: DragOverEvent) {
    if (!over) return;
    const from = stageOf(active.id);
    const to = stageOf(over.id);
    if (!from || !to || from === to) return;
    movedToNewColumn.current = true;
    const translated = active.rect.current.translated;
    changeDraft(
      moveAcross(orderRef.current, active.id as number, from, to, over.id, translated, over.rect),
    );
  }

  function onDragEnd({ active, over }: DragEndEvent) {
    const id = active.id as number;
    const stage = stageOf(id);
    const start = origin.current;
    const dropped =
      over && stage
        ? orderAfterDrop(
            orderRef.current,
            id,
            stage,
            stageOf(over.id),
            over,
            active.rect.current.translated,
          )
        : null;
    endDrag();
    const deal = deals.get(id);
    if (!dropped || !start || !deal) return;
    const index = dropped.order[dropped.stage].indexOf(id);
    if (dropped.stage === start.stage && index === start.index) return;
    showUpTo(dropped.stage, index);
    onMove(deal, dropped.stage, index);
  }

  function moveWithMenu(deal: Deal, choice: MoveChoice) {
    // A move to another stage, with no place chosen, goes to the top.
    showUpTo(choice.stage, choice.index ?? 0);
    onMenuMove(deal, choice);
  }

  // `origin` stays until the next drag: dnd-kit asks for the cancel announcement, which names
  // where the card went back to, after calling onDragCancel.
  function endDrag() {
    changeDraft(null);
    setActiveId(null);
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
      return over
        ? announcements.moved(deal.name, place)
        : announcements.cancelled(deal.name, place);
    },
    onDragCancel: ({ active }) => {
      const deal = deals.get(active.id as number);
      const start = origin.current;
      return deal && start
        ? announcements.cancelled(deal.name, { ...start, count: baseOrder[start.stage].length })
        : undefined;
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
      onDragCancel={endDrag}
      accessibility={{
        announcements: announce,
        screenReaderInstructions: { draggable: SCREEN_READER_INSTRUCTIONS },
      }}
    >
      <div className="board">
        {board.columns.map((column) => {
          const ids = order[column.stage];
          const cards = visibleIds(column.stage, ids, activeId)
            .map((id) => deals.get(id))
            .filter((d): d is Deal => d !== undefined);
          return (
            <Column
              key={column.stage}
              stage={column.stage}
              deals={cards}
              total={ids.length}
              figures={column}
              onAdd={onAdd}
              onOpen={onOpen}
              onMenuMove={moveWithMenu}
              onShowMore={() => showMore(column.stage, ids)}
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
