import type { Evidence, GateResult } from '../types.ts';

/** Gate 2. A logistic regression on character n-grams, trained by ml/train.py. Runs in the browser. */
export interface SniffModel {
  bias: number;
  threshold: number;
  grams: string[];
  idf: number[];
  weights: number[];
}

const NGRAMS = [2, 3, 4, 5];
const MAX_SEGMENT = 400;
const length = (s: string) => [...s].length;

const normalise = (text: string) =>
  text.normalize('NFKC').toLowerCase().replace(/[\p{L}\p{N}_.+-]+@[\p{L}\p{N}_.-]+/gu, ' ').replace(/\s+/g, ' ').trim();

export function segments(text: string): string[] {
  const out: string[] = [];
  for (const block of text.split(/\n+/)) {
    let current = '';
    for (const sentence of block.trim().split(/(?<=[.!?])\s+/)) {
      if (current && length(current) + length(sentence) > MAX_SEGMENT) {
        out.push(current);
        current = sentence;
      } else {
        current = `${current} ${sentence}`.trim();
      }
    }
    if (current) out.push(current);
  }
  return out;
}

function gramsOf(word: string): string[] {
  const chars = [' ', ...word, ' '];
  const out: string[] = [];
  for (const n of NGRAMS) {
    if (n >= chars.length) return [...out, chars.join('')];
    for (let i = 0; i + n <= chars.length; i++) out.push(chars.slice(i, i + n).join(''));
  }
  return out;
}

const tables = new WeakMap<SniffModel, Map<string, number>>();

function tableOf(model: SniffModel): Map<string, number> {
  let table = tables.get(model);
  if (!table) tables.set(model, (table = new Map(model.grams.map((g, i) => [g, i]))));
  return table;
}

/** The score of one segment, with the words that pushed it up, strongest first. */
export function score(segment: string, model: SniffModel): { score: number; words: string[] } {
  const table = tableOf(model);
  const words = normalise(segment).split(' ');
  const counts = new Map<number, number>();
  const byWord = words.map((word) => {
    const known = gramsOf(word).flatMap((g) => table.get(g) ?? []);
    for (const i of known) counts.set(i, (counts.get(i) ?? 0) + 1);
    return known;
  });
  let dot = 0;
  let norm = 0;
  const push = new Map<number, number>();
  for (const [i, count] of counts) {
    const value = (1 + Math.log(count)) * (model.idf[i] ?? 0);
    const weighted = value * (model.weights[i] ?? 0);
    push.set(i, weighted / count);
    dot += weighted;
    norm += value * value;
  }
  const z = model.bias + (norm > 0 ? dot / Math.sqrt(norm) : 0);
  const ranked = words
    .map((word, w) => ({ word, push: (byWord[w] ?? []).reduce((sum, i) => sum + (push.get(i) ?? 0), 0) }))
    .filter((w) => w.push > 0)
    .sort((a, b) => b.push - a.push)
    .map((w) => w.word.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''));
  return { score: 1 / (1 + Math.exp(-z)), words: [...new Set(ranked)].filter(Boolean) };
}

export function sniff(text: string, model: SniffModel): GateResult<string> & { score: number } {
  let worst = { score: 0, words: [] as string[], segment: '' };
  for (const segment of segments(text)) {
    const s = score(segment, model);
    if (s.score > worst.score) worst = { ...s, segment };
  }
  const evidence: Evidence[] = worst.segment
    ? [{ what: 'segment', detail: worst.segment }, ...worst.words.slice(0, 5).map((detail) => ({ what: 'word', detail }))]
    : [];
  return { verdict: worst.score >= model.threshold ? 'blocked' : 'pass', evidence, output: text, score: worst.score };
}
