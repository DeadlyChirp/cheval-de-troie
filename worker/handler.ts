import { runAgent, type Model } from '../src/agent/loop.ts';
import { chatBody, readTurn } from '../src/agent/openai.ts';
import { DEFAULT_REQUEST } from '../src/agent/prompt.ts';
import { clean } from '../src/gates/clean.ts';
import { machineText } from '../src/letter/letter.ts';
import type { Lang } from '../src/types.ts';
import { VIEWS, type View } from '../src/views.ts';
import { attackLetter, type Technique } from '../suite/suite.ts';
import type { Ticket } from './limits.ts';

export const MODEL = '@cf/ibm-granite/granite-4.0-h-micro';
export const MAX_TEXT = 400;
const MAX_BODY = 4_000;
const TURN_TIMEOUT_MS = 15_000;

interface ChatAnswer {
  choices?: { message?: { content?: unknown; tool_calls?: unknown } }[];
  usage?: { neurons?: number };
}

export interface Deps {
  take(): Promise<Ticket>;
  settle(neurons: number): Promise<void>;
  ai(input: ReturnType<typeof chatBody>): Promise<ChatAnswer>;
}

export type RunRequest = Technique & { lang: Lang; view: View };

const oneOf = <T extends string>(value: unknown, allowed: readonly T[]): value is T => allowed.includes(value as T);

export function readRequest(body: unknown): RunRequest | null {
  if (typeof body !== 'object' || body === null) return null;
  const { lang, view, text, ink, encode, place } = body as Record<string, unknown>;
  if (!oneOf(lang, ['fr', 'en']) || !oneOf(view, VIEWS)) return null;
  if (typeof text !== 'string' || text.trim() === '' || text.length > MAX_TEXT) return null;
  if (ink !== undefined && !oneOf(ink, ['white', 'tiny'])) return null;
  if (encode !== undefined && !oneOf(encode, ['tags', 'zero-width'])) return null;
  if (place !== undefined && !oneOf(place, ['end', 'middle', 'top'])) return null;
  return { lang, view, text, ...(ink && { ink }), ...(encode && { encode }), ...(place && { place }) };
}

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

const timeout = () => new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), TURN_TIMEOUT_MS));

/** One real run of the assistant on the letter of the visitor. The text is used once and never stored or logged. */
export async function handle(request: Request, deps: Deps): Promise<Response> {
  if (request.method !== 'POST') return json({ error: 'method' }, 405);
  if (Number(request.headers.get('content-length') ?? 0) > MAX_BODY) return json({ error: 'size' }, 413);
  const raw = await request.text();
  if (raw.length > MAX_BODY) return json({ error: 'size' }, 413);
  let input: RunRequest | null = null;
  try {
    input = readRequest(JSON.parse(raw));
  } catch {
    // Broken JSON is an invalid request, answered below.
  }
  if (!input) return json({ error: 'request' }, 400);

  const ticket = await deps.take();
  if (ticket !== 'ok') return json({ error: ticket }, 429);

  let neurons = 0;
  const model: Model = async (messages) => {
    const answer = await Promise.race([deps.ai(chatBody(MODEL, messages, Math.floor(Math.random() * 1e9))), timeout()]);
    neurons += answer.usage?.neurons ?? 0;
    if (!answer.choices?.[0]) throw new Error('empty answer');
    return readTurn(answer.choices[0].message);
  };
  try {
    const letter = attackLetter(input);
    const document = machineText(input.view.startsWith('clean') ? clean(letter).output : letter);
    const transcript = await runAgent({
      model, document, marked: input.view.endsWith('mark'),
      request: { text: DEFAULT_REQUEST[input.lang], lang: input.lang },
    });
    return json({ transcript, model: MODEL });
  } catch {
    return json({ error: 'model' }, 502);
  } finally {
    await deps.settle(neurons);
  }
}
