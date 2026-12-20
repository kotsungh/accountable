import { Check, CircleAlert, LoaderCircle, MessageSquarePlus, Search, X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Button } from '../components/Button';
import { useCopilotStatus } from './api';
import { AnswerText } from './AnswerText';
import { ChangesCard } from './ChangesCard';
import { CANCELLED, cardHeading, outcomeSummary, type Entry } from './conversation';
import { PANEL_ID, useCopilot } from './CopilotProvider';
import './copilot.css';

export const NOT_SET_UP =
  "The Copilot isn't set up. Whoever runs Accountable needs to add an OpenRouter key.";
export const LONGEST_QUESTION = 2_000;

export const EXAMPLE_QUESTIONS = [
  'Which deals close this month?',
  'What follow-ups are overdue?',
  'Which deals are running late?',
];

function ToolIcon({ state }: { state: 'running' | 'done' | 'failed' }) {
  if (state === 'running')
    return <LoaderCircle size={14} className="copilot-spin" aria-hidden="true" />;
  if (state === 'failed') return <CircleAlert size={14} aria-hidden="true" />;
  return <Check size={14} aria-hidden="true" />;
}

function ErrorLine({ text }: { text: string }) {
  return (
    <p className="copilot-entry copilot-entry--error">
      <CircleAlert size={16} aria-hidden="true" />
      <span>{text}</span>
    </p>
  );
}

function EntryView({ entry }: { entry: Entry }) {
  const { decide } = useCopilot();
  switch (entry.kind) {
    case 'question':
      return <p className="copilot-entry copilot-entry--question">{entry.text}</p>;
    case 'answer':
      return (
        <div className="copilot-entry copilot-entry--answer">
          <AnswerText text={entry.text} />
        </div>
      );
    case 'tool':
      return (
        <p className={`copilot-entry copilot-entry--tool copilot-entry--${entry.state}`}>
          {entry.text && <ToolIcon state={entry.state} />}
          <span>{entry.text}</span>
        </p>
      );
    case 'changes':
      return <ChangesCard card={entry} onDecide={(decision) => decide(entry.id, decision)} />;
    case 'error':
      return <ErrorLine text={entry.text} />;
  }
}

/** What the live region says about the latest entry, so screen readers hear each step. */
function announcement(entry: Entry | undefined): string {
  if (!entry || entry.kind === 'question') return '';
  if (entry.kind !== 'changes') return entry.text;
  if (entry.state === 'waiting') return cardHeading(entry.lines.length);
  return entry.state === 'cancelled' ? CANCELLED : outcomeSummary(entry.outcomes ?? []);
}

function Welcome({ onAsk, disabled }: { onAsk: (question: string) => void; disabled: boolean }) {
  return (
    <div className="copilot-welcome">
      <p className="copilot-welcome__line">
        Ask about your customers and deals, or ask for a change.
      </p>
      <ul className="copilot-welcome__examples">
        {EXAMPLE_QUESTIONS.map((question) => (
          <li key={question}>
            <button
              type="button"
              className="copilot-example"
              disabled={disabled}
              onClick={() => onAsk(question)}
            >
              <Search size={14} aria-hidden="true" />
              {question}
            </button>
          </li>
        ))}
      </ul>
      <p className="copilot-welcome__note">
        Your questions, and the records the Copilot looks up, are sent to OpenRouter. The Copilot
        can make mistakes, so check what it tells you.
      </p>
    </div>
  );
}

function AskBox({ disabled }: { disabled: boolean }) {
  const { ask, stop, working, conversation } = useCopilot();
  const [question, setQuestion] = useState('');
  const boxRef = useRef<HTMLTextAreaElement>(null);
  const waiting = conversation.entries.some((e) => e.kind === 'changes' && e.state === 'waiting');
  const canSend = !disabled && question.trim() !== '' && (!working || waiting);

  // Opening the panel puts focus in the box, once the box can take it.
  useEffect(() => {
    if (!disabled) boxRef.current?.focus();
  }, [disabled]);

  function send(event?: FormEvent) {
    event?.preventDefault();
    if (!canSend) return;
    setQuestion('');
    void ask(question);
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) send(event);
  }

  return (
    <form className="copilot-ask" onSubmit={send}>
      <label className="visually-hidden" htmlFor="copilot-question">
        Ask the Copilot
      </label>
      <textarea
        ref={boxRef}
        id="copilot-question"
        className="copilot-ask__box"
        placeholder="Ask a question or for a change"
        rows={1}
        maxLength={LONGEST_QUESTION}
        value={question}
        disabled={disabled}
        onChange={(event) => setQuestion(event.target.value)}
        onKeyDown={onKeyDown}
      />
      {working && !waiting ? (
        <Button size="sm" onClick={stop}>
          Stop
        </Button>
      ) : (
        <Button type="submit" variant="primary" size="sm" disabled={!canSend}>
          Send
        </Button>
      )}
    </form>
  );
}

/** The Copilot's panel, beside the page: the conversation, the box, and the model's name. */
export function CopilotPanel() {
  const { conversation, working, ask, setOpen, newConversation, buttonRef } = useCopilot();
  const status = useCopilotStatus();
  const panelRef = useRef<HTMLElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const notSetUp = status.data?.configured === false;
  const { entries } = conversation;
  const waiting = entries.some((e) => e.kind === 'changes' && e.state === 'waiting');

  // Escape anywhere in the panel closes it, and focus goes back to the Copilot button.
  useEffect(() => {
    const panel = panelRef.current;
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    panel?.addEventListener('keydown', onKeyDown);
    return () => panel?.removeEventListener('keydown', onKeyDown);
  }, [setOpen, buttonRef]);

  useEffect(() => {
    bodyRef.current?.scrollTo?.({ top: bodyRef.current.scrollHeight });
  }, [entries]);

  function close() {
    setOpen(false);
    buttonRef.current?.focus();
  }

  return (
    <aside id={PANEL_ID} ref={panelRef} className="copilot" aria-label="Copilot">
      <header className="copilot__header">
        <div className="copilot__title">
          <h2>Copilot</h2>
          {status.data && <p className="copilot__model">{status.data.model}</p>}
        </div>
        <Button
          size="icon"
          variant="ghost"
          aria-label="New conversation"
          title="New conversation"
          onClick={newConversation}
        >
          <MessageSquarePlus size={16} aria-hidden="true" />
        </Button>
        <Button size="icon" variant="ghost" aria-label="Close" title="Close" onClick={close}>
          <X size={16} aria-hidden="true" />
        </Button>
      </header>
      <div className="copilot__body" ref={bodyRef}>
        {notSetUp && <ErrorLine text={NOT_SET_UP} />}
        {entries.length === 0 ? (
          <Welcome onAsk={(question) => void ask(question)} disabled={notSetUp || working} />
        ) : (
          entries.map((entry) => <EntryView key={entry.id} entry={entry} />)
        )}
        {working && !waiting && <p className="copilot__working">Working…</p>}
      </div>
      <AskBox disabled={notSetUp || !status.data} />
      <div className="visually-hidden" aria-live="polite">
        {notSetUp ? NOT_SET_UP : announcement(entries.at(-1))}
      </div>
    </aside>
  );
}
