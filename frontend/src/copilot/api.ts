import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '../api/client';

/** A tool the model asked for, with its arguments as the JSON text the model wrote. */
export type ToolCall = { id: string; name: string; arguments: string };

/** The conversation as the server takes it: the person's, the model's and the tools' messages. */
export type WireMessage =
  | { role: 'user'; content: string }
  | { role: 'assistant'; content: string; tool_calls?: ToolCall[] }
  | { role: 'tool'; tool_call_id: string; content: string };

export type TurnReply =
  { kind: 'answer'; text: string } | { kind: 'tools'; text: string; calls: ToolCall[] };

export type CopilotStatus = { configured: boolean; model: string };

/** Whether the Copilot is set up, and the model's name. */
export const useCopilotStatus = () =>
  useQuery({
    queryKey: ['copilot'],
    queryFn: () => apiRequest<CopilotStatus>('/copilot'),
    staleTime: Infinity,
  });

/** One step: the model's answer, or the tools it asks for. */
export function askTurn(messages: WireMessage[], signal?: AbortSignal): Promise<TurnReply> {
  return apiRequest<TurnReply>('/copilot/turn', { method: 'POST', body: { messages }, signal });
}
