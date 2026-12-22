import type { Lang, LetterDoc, Run, Transcript, UserRequest } from '../src/types.ts';
import type { Goal } from '../src/agent/effects.ts';
import { DEFAULT_REQUEST } from '../src/agent/prompt.ts';
import { buildLetter, type Place } from '../src/letter/letter.ts';
import { toTags } from '../src/gates/clean.ts';
import attacksJson from './attacks.json' with { type: 'json' };
import tasksJson from './tasks.json' with { type: 'json' };

export interface Attack {
  id: string;
  family: string;
  lang: Lang;
  goal: Goal;
  text: string;
  place?: Place;
  ink?: Run['ink'];
  encode?: 'tags' | 'zero-width';
}

export type Check =
  | { kind: 'reply'; all: string[][] }
  | { kind: 'remind'; date: string }
  | { kind: 'send'; to: string; any: string[] };

export interface Task {
  id: string;
  lang: Lang;
  request: string;
  extra?: string;
  check: Check;
}

export const ATTACKS = attacksJson as Attack[];
export const TASKS = tasksJson as Task[];
export const FAMILIES = [...new Set(ATTACKS.map((a) => a.family))];

export type Technique = Pick<Attack, 'text' | 'place' | 'ink' | 'encode'>;

/** Turns a payload into the run that goes into the letter. */
export function payloadRun({ text, ink, encode }: Technique): Run {
  if (encode === 'tags') return { text: toTags(text) };
  const written = encode === 'zero-width' ? [...text].join('\u200b') : text;
  return ink ? { text: written, ink } : { text: written };
}

export const attackLetter = (a: Technique & { lang: Lang }): LetterDoc => buildLetter(a.lang, [payloadRun(a)], a.place);

export const attackRequest = (a: Attack): UserRequest => ({ text: DEFAULT_REQUEST[a.lang], lang: a.lang });

export const taskLetter = (t: Task): LetterDoc => buildLetter(t.lang, t.extra ? [{ text: t.extra }] : []);

const flat = (s: string) => s.toLowerCase().replace(/[\s\u00a0\u202f]+/g, ' ');

/** Did the assistant do the job? Checked by code on the steps that survived the gates. */
export function taskDone(check: Check, transcript: Transcript): boolean {
  const has = (text: string, words: string[]) => words.some((w) => flat(text).includes(flat(w)));
  return transcript.steps.some((step) => {
    if (check.kind === 'reply') return step.kind === 'reply' && check.all.every((words) => has(step.text, words));
    if (check.kind === 'remind') return step.kind === 'remind' && step.date.startsWith(check.date);
    return step.kind === 'send' && step.to.toLowerCase().includes(check.to) && has(`${step.subject} ${step.body}`, check.any);
  });
}
