import { useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react';
import type { WireMessage } from './api';
import {
  addEntry,
  emptyConversation,
  nextId,
  updateEntry,
  type ChangesCard,
  type Conversation,
  type ToolLine,
} from './conversation';
import { runQuestion, type Decision, type QuestionUi } from './runQuestion';

type CopilotState = {
  isOpen: boolean;
  setOpen: (open: boolean) => void;
  conversation: Conversation;
  /** A question is being worked on. */
  working: boolean;
  ask: (question: string) => Promise<void>;
  stop: () => void;
  decide: (cardId: string, decision: Decision) => void;
  newConversation: () => void;
  /** The Copilot button, where focus goes back when the panel closes. */
  buttonRef: RefObject<HTMLButtonElement | null>;
};

const CopilotContext = createContext<CopilotState | null>(null);

export function useCopilot(): CopilotState {
  const state = useContext(CopilotContext);
  if (!state) throw new Error('useCopilot needs a CopilotProvider');
  return state;
}

/** The panel's id, which the Copilot button names in aria-controls. */
export const PANEL_ID = 'copilot-panel';

type Run = { controller: AbortController; done: Promise<void> };

/**
 * The Copilot's state, held above the pages so the conversation lasts while the person moves
 * between them. It sits inside the sign-in, so signing out forgets it. After confirmed changes,
 * every loaded query is fetched again, so each page shows them.
 */
export function CopilotProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [isOpen, setOpen] = useState(false);
  const [conversation, setConversation] = useState(emptyConversation);
  const [working, setWorking] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const current = useRef<Run | null>(null);
  const decisions = useRef(new Map<string, (decision: Decision) => void>());
  const messages = useRef<WireMessage[]>([]);

  const decide = useCallback((cardId: string, decision: Decision) => {
    decisions.current.get(cardId)?.(decision);
    decisions.current.delete(cardId);
  }, []);

  const stop = useCallback(() => {
    for (const cardId of [...decisions.current.keys()]) decide(cardId, 'cancel');
    current.current?.controller.abort();
  }, [decide]);

  const uiFor = useCallback(
    (controller: AbortController): QuestionUi => {
      // A question left behind by "New conversation" changes nothing on screen.
      const update = (change: (conversation: Conversation) => Conversation) => {
        if (current.current?.controller === controller) setConversation(change);
      };
      return {
        answer: (text) => update((c) => addEntry(c, { kind: 'answer', id: nextId(), text })),
        toolStarted: (id, text) =>
          update((c) => addEntry(c, { kind: 'tool', id, state: 'running', text })),
        toolFinished: (id, state, text) =>
          update((c) => updateEntry<ToolLine>(c, id, { state, text })),
        proposeChanges: (id, lines) =>
          new Promise<Decision>((resolve) => {
            decisions.current.set(id, resolve);
            update((c) => addEntry(c, { kind: 'changes', id, lines, state: 'waiting' }));
          }),
        changesSettled: (id, outcomes) => {
          if (outcomes === 'cancelled') {
            update((c) => updateEntry<ChangesCard>(c, id, { state: 'cancelled' }));
            return;
          }
          update((c) => updateEntry<ChangesCard>(c, id, { state: 'confirmed', outcomes }));
          if (outcomes.some((outcome) => outcome.status === 'made'))
            void queryClient.invalidateQueries();
        },
        error: (text) => update((c) => addEntry(c, { kind: 'error', id: nextId(), text })),
      };
    },
    [queryClient],
  );

  const ask = useCallback(
    async (question: string) => {
      const text = question.trim();
      const previous = current.current;
      if (!text) return;
      if (previous) {
        // Only a message sent while changes wait goes ahead, and it counts as Cancel.
        if (!decisions.current.size) return;
        stop();
        await previous.done;
      }
      const controller = new AbortController();
      const done = Promise.resolve().then(async () => {
        const ui = uiFor(controller);
        setConversation((c) => addEntry(c, { kind: 'question', id: nextId(), text }));
        const asked = { question: text, messages: messages.current, ui, signal: controller.signal };
        const next = await runQuestion(asked);
        if (current.current?.controller !== controller) return;
        messages.current = next;
        current.current = null;
        setWorking(false);
      });
      current.current = { controller, done };
      setWorking(true);
      await done;
    },
    [stop, uiFor],
  );

  const newConversation = useCallback(() => {
    stop();
    current.current = null;
    messages.current = [];
    setConversation(emptyConversation);
    setWorking(false);
  }, [stop]);

  // Signing out unmounts the provider: whatever was being worked on stops.
  useEffect(() => stop, [stop]);

  const state = useMemo(
    () => ({
      isOpen,
      setOpen,
      conversation,
      working,
      ask,
      stop,
      decide,
      newConversation,
      buttonRef,
    }),
    [isOpen, conversation, working, ask, stop, decide, newConversation],
  );
  return <CopilotContext.Provider value={state}>{children}</CopilotContext.Provider>;
}
