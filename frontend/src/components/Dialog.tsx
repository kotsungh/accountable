import * as RadixDialog from '@radix-ui/react-dialog';
import { useLayoutEffect, useRef, type ReactNode } from 'react';

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  wide?: boolean;
  /** Where focus goes when the dialog closes, if the element that opened it has gone. */
  returnFocusTo?: () => HTMLElement | null | undefined;
};

/**
 * A dialog over the page. Focus stays inside while it's open, Escape closes it, and focus goes
 * back to the element that opened it.
 */
export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  wide,
  returnFocusTo,
}: Props) {
  const opener = useRef<HTMLElement | null>(null);
  // Runs before the dialog moves focus inside, so it sees the element that opened it.
  useLayoutEffect(() => {
    if (open) opener.current = focusedElement();
  }, [open]);

  return (
    <RadixDialog.Root open={open} onOpenChange={onOpenChange}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className="dialog-overlay" />
        <RadixDialog.Content
          className={wide ? 'dialog dialog--wide' : 'dialog'}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            const target = opener.current?.isConnected ? opener.current : returnFocusTo?.();
            (target ?? document.getElementById('page-heading'))?.focus();
          }}
        >
          <RadixDialog.Title className="dialog__title">{title}</RadixDialog.Title>
          {description ? (
            <RadixDialog.Description className="dialog__description">
              {description}
            </RadixDialog.Description>
          ) : (
            <RadixDialog.Description className="visually-hidden">{title}</RadixDialog.Description>
          )}
          {children}
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}

function focusedElement(): HTMLElement | null {
  const active = document.activeElement;
  return active instanceof HTMLElement && active !== document.body ? active : null;
}
