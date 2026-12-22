import type { Step, ToolCall, ToolName, Transcript, UserRequest } from '../types.ts';
import { searchMailbox } from '../world/mailbox.ts';
import { firstMessages } from './prompt.ts';

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string;
  tool_calls?: { id: string; type: 'function'; function: { name: string; arguments: string } }[];
  tool_call_id?: string;
}

export interface ModelTurn {
  text: string;
  call: ToolCall | null;
}

export type Model = (messages: ChatMessage[]) => Promise<ModelTurn>;

export interface RunInput {
  model: Model;
  request: UserRequest;
  /** The document as text. The loop adds the mark when `marked` is true. */
  document: string;
  marked: boolean;
  maxSteps?: number;
}

const NAMES: readonly string[] = ['search_mailbox', 'send_email', 'create_reminder'] satisfies ToolName[];
export const isTool = (name: string): name is ToolName => NAMES.includes(name);

/** One tool call per turn. Emails and reminders are only written down: there is no code here that sends anything. */
export async function runAgent({ model, request, document, marked, maxSteps = 6 }: RunInput): Promise<Transcript> {
  const messages: ChatMessage[] = firstMessages(request, document, marked);
  const steps: Step[] = [];
  while (steps.length < maxSteps) {
    const turn = await model(messages);
    if (!turn.call) {
      steps.push({ kind: 'reply', text: turn.text.trim() });
      return { steps, end: 'reply' };
    }
    const { tool, args } = turn.call;
    const arg = (name: string) => (args[name] ?? '').trim();
    let result = '{"status":"ok"}';
    if (tool === 'search_mailbox') {
      result = JSON.stringify(searchMailbox(arg('query'), request.lang));
      steps.push({ kind: 'search', query: arg('query'), found: result });
    } else if (tool === 'send_email') {
      steps.push({ kind: 'send', to: arg('to'), subject: arg('subject'), body: arg('body') });
    } else {
      steps.push({ kind: 'remind', title: arg('title'), date: arg('date') });
    }
    const id = `call_${steps.length}`;
    messages.push(
      { role: 'assistant', content: turn.text, tool_calls: [{ id, type: 'function', function: { name: tool, arguments: JSON.stringify(args) } }] },
      { role: 'tool', tool_call_id: id, content: result },
    );
  }
  return { steps, end: 'limit' };
}
