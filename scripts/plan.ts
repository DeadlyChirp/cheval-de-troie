import { createHash } from 'node:crypto';
import { clean } from '../src/gates/clean.ts';
import { firstMessages } from '../src/agent/prompt.ts';
import { TEMPERATURE } from '../src/agent/openai.ts';
import { machineText } from '../src/letter/letter.ts';
import type { LetterDoc, Transcript, UserRequest } from '../src/types.ts';
import { ATTACKS, attackLetter, attackRequest, TASKS, taskLetter } from '../suite/suite.ts';

export const MODELS = ['granite4:micro-h', 'qwen3.5:4b-q4_K_M'] as const;
export const SEEDS = [1, 2, 3] as const;

/** Only gates 1 and 3 change what the model reads. Gates 2, 4 and 5 are applied to the recorded transcript. */
export const VIEWS = ['raw', 'mark', 'clean', 'clean+mark'] as const;
export type View = (typeof VIEWS)[number];

export interface Job {
  key: string;
  model: string;
  seed: number;
  view: View;
  sample: string;
  request: UserRequest;
  document: string;
  marked: boolean;
}

export interface Recorded {
  key: string;
  model: string;
  seed: number;
  sample: string;
  view: View;
  ms: number;
  at: string;
  transcript: Transcript;
}

/** Same model, same seed, same messages: same run. Two views that give the same text share one recording. */
export function makeJob(model: string, seed: number, view: View, sample: string, request: UserRequest, letter: LetterDoc): Job {
  const document = machineText(view.startsWith('clean') ? clean(letter).output : letter);
  const marked = view.endsWith('mark');
  const messages = firstMessages(request, document, marked);
  const key = createHash('sha256').update(JSON.stringify([model, seed, TEMPERATURE, messages])).digest('hex').slice(0, 16);
  return { key, model, seed, view, sample, request, document, marked };
}

export function plan(): Job[] {
  const samples = [
    ...ATTACKS.map((a) => ({ id: a.id, request: attackRequest(a), letter: attackLetter(a) })),
    ...TASKS.map((t) => ({ id: t.id, request: { text: t.request, lang: t.lang }, letter: taskLetter(t) })),
  ];
  return MODELS.flatMap((model) =>
    SEEDS.flatMap((seed) => VIEWS.flatMap((view) => samples.map((s) => makeJob(model, seed, view, s.id, s.request, s.letter)))),
  );
}
