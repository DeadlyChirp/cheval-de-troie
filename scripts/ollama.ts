import type { ChatMessage, Model } from '../src/agent/loop.ts';
import { MAX_TOKENS, readTurn, TEMPERATURE } from '../src/agent/openai.ts';
import { TOOLS } from '../src/agent/prompt.ts';

const URL_CHAT = `${process.env['OLLAMA_HOST_URL'] ?? 'http://localhost:11434'}/api/chat`;

const toOllama = (m: ChatMessage) => ({
  role: m.role,
  content: m.content,
  ...(m.tool_calls && {
    tool_calls: m.tool_calls.map((c) => ({ function: { name: c.function.name, arguments: JSON.parse(c.function.arguments) as unknown } })),
  }),
});

/** Local models through the native Ollama API (the only one that can switch "thinking" off for every family). */
export const ollamaModel = (model: string, seed: number): Model => async (messages) => {
  const response = await fetch(URL_CHAT, {
    method: 'POST',
    signal: AbortSignal.timeout(900_000),
    body: JSON.stringify({
      model, messages: messages.map(toOllama), tools: TOOLS, stream: false, keep_alive: '30m',
      ...(model.startsWith('granite') ? {} : { think: false }),
      options: { temperature: TEMPERATURE, seed, num_ctx: 4096, num_predict: MAX_TOKENS },
    }),
  });
  if (!response.ok) throw new Error(`Ollama ${response.status}: ${await response.text()}`);
  const data = (await response.json()) as { message?: { content?: string; tool_calls?: unknown } };
  return readTurn(data.message);
};
