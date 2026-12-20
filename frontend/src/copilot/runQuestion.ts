import { ApiError, errorMessage } from '../api/client';
import { askTurn, type ToolCall, type WireMessage } from './api';
import { nextId, type ChangeOutcome } from './conversation';
import {
  tools as allTools,
  type Change,
  type LinePart,
  type Lookup,
  type ProposedChange,
  type Tool,
} from './tools';

/** One question takes at most this many steps, each one request to the model. */
export const MOST_STEPS = 8;
/** The server takes at most this many messages in a conversation. */
export const MOST_MESSAGES = 100;
/** A tool result longer than this isn't sent: the server would refuse it. */
const LONGEST_RESULT = 60_000;

export const TOO_MANY_STEPS = "I couldn't finish this in 8 steps. Try asking for less at once.";
export const TOO_LONG = 'This conversation is too long. Start a new conversation.';

export type Decision = 'confirm' | 'cancel';

/** What the panel shows as the question is worked out. */
export type QuestionUi = {
  answer: (text: string) => void;
  toolStarted: (id: string, text: string) => void;
  toolFinished: (id: string, state: 'done' | 'failed', text: string) => void;
  /** Shows the card of changes, and resolves once the person confirms or cancels. */
  proposeChanges: (id: string, lines: LinePart[][]) => Promise<Decision>;
  changesSettled: (id: string, outcomes: ChangeOutcome[] | 'cancelled') => void;
  error: (text: string) => void;
};

type Question = {
  question: string;
  /** The conversation so far, as the server takes it. */
  messages: WireMessage[];
  ui: QuestionUi;
  /** Stop: ends the question where it is. */
  signal: AbortSignal;
  tools?: Tool[];
};

/**
 * Works out one question: asks the model for a step, runs the lookups it asks for, gathers its
 * changes into one card and waits for Confirm or Cancel, then sends the results back, until it
 * answers. Returns the conversation to send next time, which always ends at a whole step.
 */
export async function runQuestion({
  question,
  messages,
  ui,
  signal,
  tools = allTools,
}: Question): Promise<WireMessage[]> {
  let conversation: WireMessage[] = [...messages, { role: 'user', content: question }];
  for (let step = 0; step < MOST_STEPS; step += 1) {
    if (conversation.length > MOST_MESSAGES) {
      ui.error(TOO_LONG);
      return conversation;
    }
    const reply = await askForStep(conversation, ui, signal);
    if (!reply) return conversation;
    if (reply.text) ui.answer(reply.text);
    if (reply.kind === 'answer')
      return [...conversation, { role: 'assistant', content: reply.text }];

    const results = await runCalls(reply.calls, tools, ui, signal);
    conversation = [
      ...conversation,
      { role: 'assistant', content: reply.text, tool_calls: reply.calls },
      ...results,
    ];
    if (signal.aborted) return conversation;
  }
  ui.error(TOO_MANY_STEPS);
  return conversation;
}

async function askForStep(conversation: WireMessage[], ui: QuestionUi, signal: AbortSignal) {
  try {
    return await askTurn(conversation, signal);
  } catch (error) {
    if (!signal.aborted) ui.error(errorMessage(error));
    return null;
  }
}

type Parsed = { tool: Tool; args: Record<string, unknown> } | { error: string };

function parseCall(call: ToolCall, tools: Tool[]): Parsed {
  const tool = tools.find((candidate) => candidate.name === call.name);
  if (!tool) return { error: `There's no tool called ${call.name}.` };
  let args: unknown;
  try {
    args = JSON.parse(call.arguments || '{}');
  } catch {
    return { error: `The arguments for ${call.name} weren't valid JSON.` };
  }
  if (typeof args !== 'object' || args === null || Array.isArray(args)) {
    return { error: `The arguments for ${call.name} weren't a JSON object.` };
  }
  return { tool, args: args as Record<string, unknown> };
}

/** Why a tool failed, in plain words. */
function failureReason(error: unknown): string {
  if (error instanceof ApiError && error.status === 404) return "it's been deleted";
  return errorMessage(error);
}

async function runLookup(tool: Lookup, args: Record<string, unknown>, ui: QuestionUi) {
  const id = nextId();
  try {
    ui.toolStarted(id, tool.running(args));
    const { result, done } = await tool.run(args);
    ui.toolFinished(id, 'done', done);
    return result;
  } catch (error) {
    const reason = failureReason(error);
    ui.toolFinished(id, 'failed', `Couldn't ${tool.failure}: ${reason}`);
    return { error: reason };
  }
}

type Proposal = { call: ToolCall; change: ProposedChange };

async function propose(
  tool: Change,
  args: Record<string, unknown>,
  call: ToolCall,
  ui: QuestionUi,
): Promise<Proposal | { error: string }> {
  try {
    return { call, change: await tool.propose(args) };
  } catch (error) {
    const reason = failureReason(error);
    const id = nextId();
    ui.toolStarted(id, '');
    ui.toolFinished(id, 'failed', `Couldn't ${tool.failure}: ${reason}`);
    return { error: reason };
  }
}

function toolResult(id: string, result: unknown): WireMessage {
  let content = JSON.stringify(result ?? null);
  if (content.length > LONGEST_RESULT) {
    content = JSON.stringify({ error: 'The result was too large. Ask for fewer records.' });
  }
  return { role: 'tool', tool_call_id: id, content };
}

/** Runs one step's calls: lookups at once, then every change in one card. Results keep the calls' order. */
async function runCalls(
  calls: ToolCall[],
  tools: Tool[],
  ui: QuestionUi,
  signal: AbortSignal,
): Promise<WireMessage[]> {
  const results = new Map<string, unknown>();
  const proposals: Proposal[] = [];
  for (const call of calls) {
    if (signal.aborted) {
      results.set(call.id, { status: 'stopped' });
      continue;
    }
    const parsed = parseCall(call, tools);
    if ('error' in parsed) results.set(call.id, { error: parsed.error });
    else if (parsed.tool.kind === 'lookup')
      results.set(call.id, await runLookup(parsed.tool, parsed.args, ui));
    else {
      const proposal = await propose(parsed.tool, parsed.args, call, ui);
      if ('error' in proposal) results.set(call.id, proposal);
      else proposals.push(proposal);
    }
  }
  if (proposals.length) {
    const outcomes = await decide(proposals, ui, signal);
    proposals.forEach(({ call }, index) => results.set(call.id, outcomes[index]));
  }
  return calls.map((call) => toolResult(call.id, results.get(call.id)));
}

/** Shows the changes, and once confirmed makes them in order, stopping at the first refusal. */
async function decide(
  proposals: Proposal[],
  ui: QuestionUi,
  signal: AbortSignal,
): Promise<(ChangeOutcome | { status: 'cancelled' })[]> {
  const id = nextId();
  const lines = proposals.map(({ change }) => change.line);
  const decision = signal.aborted ? 'cancel' : await ui.proposeChanges(id, lines);
  if (decision === 'cancel') {
    ui.changesSettled(id, 'cancelled');
    return proposals.map(() => ({ status: 'cancelled' }));
  }
  const outcomes: ChangeOutcome[] = [];
  for (const { change } of proposals) {
    if (outcomes.some((outcome) => outcome.status === 'refused')) {
      outcomes.push({ status: 'not made' });
      continue;
    }
    try {
      await change.make();
      outcomes.push({ status: 'made' });
    } catch (error) {
      outcomes.push({ status: 'refused', reason: errorMessage(error) });
    }
  }
  ui.changesSettled(id, outcomes);
  return outcomes;
}
