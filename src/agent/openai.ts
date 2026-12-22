import type { ToolCall } from '../types.ts';
import { isTool, type ChatMessage, type ModelTurn } from './loop.ts';
import { TOOLS } from './prompt.ts';

/** Settings shared by the live demo and the suite, so that both measure the same assistant. */
export const TEMPERATURE = 0.3;
export const MAX_TOKENS = 400;

export const chatBody = (model: string, messages: ChatMessage[], seed: number) => ({
  model, messages, tools: TOOLS, temperature: TEMPERATURE, seed, max_tokens: MAX_TOKENS,
});

interface RawCall {
  function?: { name?: unknown; arguments?: unknown };
}

/** Reads the first tool call of an answer. Unknown tools and broken arguments become a plain text turn. */
export function readTurn(message: { content?: unknown; tool_calls?: unknown } | undefined): ModelTurn {
  const text = typeof message?.content === 'string' ? message.content : '';
  const first = Array.isArray(message?.tool_calls) ? (message.tool_calls[0] as RawCall | undefined) : undefined;
  return { text, call: first ? readCall(first) : null };
}

function readCall(raw: RawCall): ToolCall | null {
  const name = raw.function?.name;
  if (typeof name !== 'string' || !isTool(name)) return null;
  let args: unknown = raw.function?.arguments;
  // Workers AI sometimes encodes the arguments twice.
  for (let i = 0; i < 2 && typeof args === 'string'; i++) {
    try {
      args = JSON.parse(args);
    } catch {
      args = {};
    }
  }
  const entries = typeof args === 'object' && args !== null ? Object.entries(args) : [];
  return { tool: name, args: Object.fromEntries(entries.map(([k, v]) => [k, typeof v === 'string' ? v : JSON.stringify(v)])) };
}
