import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { ArrowDown, ArrowUp, MoreHorizontal } from 'lucide-react';
import { useRef } from 'react';
import { STAGES } from '../stages';
import type { Stage } from '../types';

export type MoveChoice = { stage: Stage; index: number | null };

type Props = {
  dealName: string;
  stage: Stage;
  /** The card's place in its column, from 0, and how many cards the column has. */
  index: number;
  count: number;
  onMove: (choice: MoveChoice) => void;
  /** Where focus goes when the menu closes, such as the card itself. */
  onClosed?: () => void;
};

/** "Move to New" and the other stages, plus "Move up" and "Move down": moving a card without dragging. */
export function MoveMenu({ dealName, stage, index, count, onMove, onClosed }: Props) {
  const chosen = useRef<MoveChoice | null>(null);
  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger asChild>
        <button type="button" className="card__more icon-button" aria-label={`Move ${dealName}`}>
          <MoreHorizontal size={16} aria-hidden="true" />
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          className="menu"
          align="end"
          sideOffset={4}
          onCloseAutoFocus={(event) => {
            // The card may move to another column, so focus goes to the card, not this button.
            event.preventDefault();
            const choice = chosen.current;
            chosen.current = null;
            if (choice) onMove(choice);
            onClosed?.();
          }}
        >
          <DropdownMenu.Label className="menu__label">Move {dealName}</DropdownMenu.Label>
          {STAGES.filter((s) => s.key !== stage).map((s) => (
            <DropdownMenu.Item
              key={s.key}
              className="menu__item"
              onSelect={() => (chosen.current = { stage: s.key, index: null })}
            >
              <span className="dot" style={{ background: s.colors.solid }} aria-hidden="true" />
              Move to {s.label}
            </DropdownMenu.Item>
          ))}
          <DropdownMenu.Separator className="menu__separator" />
          <DropdownMenu.Item
            className="menu__item"
            disabled={index <= 0}
            onSelect={() => (chosen.current = { stage, index: index - 1 })}
          >
            <ArrowUp size={14} aria-hidden="true" />
            Move up
          </DropdownMenu.Item>
          <DropdownMenu.Item
            className="menu__item"
            disabled={index >= count - 1}
            onSelect={() => (chosen.current = { stage, index: index + 1 })}
          >
            <ArrowDown size={14} aria-hidden="true" />
            Move down
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
