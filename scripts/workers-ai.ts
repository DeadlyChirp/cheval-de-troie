import type { Model } from '../src/agent/loop.ts';
import { chatBody, readTurn } from '../src/agent/openai.ts';

/** Any OpenAI-shaped endpoint in front of Workers AI, for example `wrangler dev` with an AI binding. */
const ENDPOINT = process.env['WORKERS_AI_URL'] ?? 'http://localhost:8790';

export let neurons = 0;

export const workersAiModel = (model: string, seed: number): Model => async (messages) => {
  const response = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    signal: AbortSignal.timeout(90_000),
    body: JSON.stringify(chatBody(model, messages, seed)),
  });
  if (!response.ok) throw new Error(`Workers AI ${response.status}`);
  const data = (await response.json()) as {
    choices?: { message?: { content?: unknown; tool_calls?: unknown } }[];
    usage?: { neurons?: number };
  };
  if (!data.choices?.[0]) throw new Error('Workers AI: empty answer');
  neurons += data.usage?.neurons ?? 0;
  return readTurn(data.choices[0].message);
};
