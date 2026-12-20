import { Sparkles } from 'lucide-react';

import { PANEL_ID, useCopilot } from './CopilotProvider';

/** The Copilot button in the top band: opens and closes the panel. */
export function CopilotButton() {
  const { isOpen, setOpen, buttonRef } = useCopilot();
  return (
    <button
      ref={buttonRef}
      type="button"
      className={isOpen ? 'copilot-button copilot-button--open' : 'copilot-button'}
      aria-expanded={isOpen}
      aria-controls={isOpen ? PANEL_ID : undefined}
      onClick={() => setOpen(!isOpen)}
    >
      <Sparkles size={16} aria-hidden="true" />
      Copilot
    </button>
  );
}
