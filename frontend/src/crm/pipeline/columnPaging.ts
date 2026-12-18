import { useCallback, useState } from 'react';
import { BOARD_ORDER } from '../rules';
import type { Stage } from '../types';
import { focusCardSoon } from './DealCard';

/** A long column shows this many cards at first, and this many more each time it's asked to. */
export const CARDS_PER_STEP = 25;

type Shown = Record<Stage, number>;

const firstStep = () =>
  Object.fromEntries(BOARD_ORDER.map((stage) => [stage, CARDS_PER_STEP])) as Shown;

/**
 * How many cards each column shows. Drawing hundreds of cards at once made the board slow to
 * open, so a long column shows its first cards and a button for the rest.
 */
export function useColumnPaging() {
  const [shown, setShown] = useState<Shown>(firstStep);

  /** The cards a column shows, always including the one being dragged. */
  const visibleIds = (stage: Stage, ids: number[], draggedId: number | null) =>
    ids.slice(0, Math.max(shown[stage], ids.indexOf(draggedId ?? -1) + 1));

  /** Shows a column at least down to `index`, so a card moved there is never out of sight. */
  const showUpTo = useCallback((stage: Stage, index: number) => {
    setShown((current) => (index < current[stage] ? current : { ...current, [stage]: index + 1 }));
  }, []);

  /** Shows the next cards, and focuses the first of them, since the button may disappear. */
  const showMore = (stage: Stage, ids: number[]) => {
    const firstNew = ids[shown[stage]];
    setShown((current) => ({ ...current, [stage]: current[stage] + CARDS_PER_STEP }));
    if (firstNew !== undefined) focusCardSoon(firstNew);
  };

  return { visibleIds, showUpTo, showMore };
}
