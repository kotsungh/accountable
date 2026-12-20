import type { LinePart } from './tools';

/** What became of one change in a confirmed list. */
export type ChangeOutcome =
  { status: 'made' } | { status: 'refused'; reason: string } | { status: 'not made' };

export type ToolLine = {
  kind: 'tool';
  id: string;
  state: 'running' | 'done' | 'failed';
  text: string;
};

export type ChangesCard = {
  kind: 'changes';
  id: string;
  lines: LinePart[][];
  state: 'waiting' | 'confirmed' | 'cancelled';
  /** Each change's outcome, once confirmed, in the order shown. */
  outcomes?: ChangeOutcome[];
};

/** One thing shown in the panel's conversation. */
export type Entry =
  | { kind: 'question'; id: string; text: string }
  | { kind: 'answer'; id: string; text: string }
  | { kind: 'error'; id: string; text: string }
  | ToolLine
  | ChangesCard;

/** What the panel shows. What the server is sent lives with the provider. */
export type Conversation = { entries: Entry[] };

export const emptyConversation: Conversation = { entries: [] };

let lastId = 0;

/** An id for a new entry, unique while the page is open. */
export function nextId(): string {
  lastId += 1;
  return `entry-${lastId}`;
}

export function addEntry(conversation: Conversation, entry: Entry): Conversation {
  return { ...conversation, entries: [...conversation.entries, entry] };
}

/** Changes one entry, found by its id. */
export function updateEntry<E extends Entry>(
  conversation: Conversation,
  id: string,
  change: Partial<E>,
): Conversation {
  return {
    ...conversation,
    entries: conversation.entries.map((entry) =>
      entry.id === id ? ({ ...entry, ...change } as Entry) : entry,
    ),
  };
}

/** The card of changes still waiting for Confirm or Cancel, if there is one. */
export function waitingCard(conversation: Conversation): ChangesCard | undefined {
  return conversation.entries.find(
    (entry): entry is ChangesCard => entry.kind === 'changes' && entry.state === 'waiting',
  );
}

/** The card's heading: "Make this change?" or "Make these 3 changes?". */
export function cardHeading(count: number): string {
  return count === 1 ? 'Make this change?' : `Make these ${count} changes?`;
}

/** The card's main button: "Make this change" or "Make 3 changes". */
export function confirmLabel(count: number): string {
  return count === 1 ? 'Make this change' : `Make ${count} changes`;
}

/** What the card says once confirmed. */
export function outcomeSummary(outcomes: ChangeOutcome[]): string {
  const made = outcomes.filter((outcome) => outcome.status === 'made').length;
  if (made === outcomes.length) {
    return made === 1 ? 'Done: 1 change made.' : `Done: ${made} changes made.`;
  }
  const refused = outcomes.find((outcome) => outcome.status === 'refused');
  const reason = refused?.status === 'refused' ? refused.reason : 'it was refused';
  const madeWords = made === 1 ? '1 change was made' : `${made} changes were made`;
  return `${made === 0 ? 'No changes were made' : madeWords}. The next wasn't made: ${reason}`;
}

export const CANCELLED = 'Cancelled. Nothing was changed.';
