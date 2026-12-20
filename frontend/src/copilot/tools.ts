import { crmTools } from '../crm/copilotTools';

/** A tool's arguments, as the model wrote them. Each tool checks its own. */
export type ToolArguments = Record<string, unknown>;

/** A piece of a line in the panel: plain text, or a record's name linking to its page. */
export type LinePart = string | { text: string; href: string };

/** A tool that reads. It runs as soon as the model asks for it. */
export type Lookup = {
  kind: 'lookup';
  name: string;
  /** The line while it runs, such as "Finding deals closing Dec 1 to Dec 31, 2026…". */
  running: (args: ToolArguments) => string;
  /** Runs it: what the model gets back, and the line once it's done. */
  run: (args: ToolArguments) => Promise<{ result: unknown; done: string }>;
  /** What it was doing, for "Couldn't open the deal: …". */
  failure: string;
};

/** A change, worded from the record's current values, and made only once confirmed. */
export type ProposedChange = {
  line: LinePart[];
  make: () => Promise<unknown>;
};

/** A tool that changes something. It only proposes the change. */
export type Change = {
  kind: 'change';
  name: string;
  /** Reads the record's current values and words the change. Throws if it can't be made. */
  propose: (args: ToolArguments) => Promise<ProposedChange>;
  failure: string;
};

export type Tool = Lookup | Change;

/** Every area's tools, in one list. A new area adds its own here. */
export const tools: Tool[] = [...crmTools];
