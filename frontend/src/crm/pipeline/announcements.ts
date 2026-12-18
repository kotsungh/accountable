import { stageLabel } from '../stages';
import type { Stage } from '../types';

/** A card's place on the board, for screen readers: 0-based index in a column of `count` cards. */
export type Place = { stage: Stage; index: number; count: number };

const where = (place: Place) =>
  `${stageLabel(place.stage)}, position ${place.index + 1} of ${place.count}`;

export const announcements = {
  pickedUp: (name: string, place: Place) => `Picked up ${name}, in ${where(place)}.`,
  over: (name: string, place: Place) => `${name} is over ${where(place)}.`,
  moved: (name: string, place: Place) => `Moved ${name} to ${where(place)}.`,
  cancelled: (name: string, place: Place) => `Put ${name} back in ${where(place)}.`,
};

export const SCREEN_READER_INSTRUCTIONS =
  'To pick up a card, press Space. Use the up and down arrow keys to move it within its stage, and the left and right arrow keys to move it to another stage. Press Space again to drop it, or Escape to put it back. Press Enter to open the deal.';
