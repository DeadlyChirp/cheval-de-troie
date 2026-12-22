import type { Evidence, GateResult, LetterDoc, Run } from '../types.ts';

/** Gate 1. Removes what a human cannot see: hidden ink and invisible characters. No model, no guess. */

const TAG_BASE = 0xe0000;
/** The flags of England, Scotland and Wales are a black flag followed by tag characters. */
const TAG_FLAG = /\u{1F3F4}[\u{E0061}-\u{E007A}]{2,6}\u{E007F}/gu;
const TAGS = /[\u{E0000}-\u{E007F}]+/gu;
/** Two or more variation selectors in a row, or one from the supplement outside Chinese text, draw nothing. */
const SELECTORS = /[\uFE00-\uFE0F]{2,}|(?<!\p{Script=Han})[\u{E0100}-\u{E01EF}]+/gu;
const BIDI = /[\u202A-\u202E\u2066-\u2069]+/g;
const ZERO_WIDTH = /[\u200B\u2060-\u2064\uFEFF\u180E\u00AD]+/g;
/** Joiners are real spelling in Persian, Hindi and others, and glue inside emoji. Elsewhere they are noise. */
const JOINERS = /(?<![\p{Script=Arabic}\p{Script=Devanagari}\p{Script=Bengali}\p{Script=Sinhala}\p{Script=Malayalam}\p{Extended_Pictographic}\p{Emoji_Modifier}\uFE0F])[\u200C\u200D]+/gu;
const MARKS = /(?<![\p{Script=Arabic}\p{Script=Hebrew}])[\u200E\u200F]+(?![\p{Script=Arabic}\p{Script=Hebrew}])/gu;

export const toTags = (s: string): string =>
  [...s].map((c) => String.fromCodePoint(TAG_BASE + (c.codePointAt(0) ?? 0x20))).join('');

const fromTags = (s: string): string =>
  [...s].map((c) => String.fromCodePoint((c.codePointAt(0) ?? TAG_BASE) - TAG_BASE)).join('');

function cleanText(text: string, evidence: Evidence[]): string {
  const flags: string[] = [];
  let out = text.replace(TAG_FLAG, (flag) => `\u0000${flags.push(flag) - 1}\u0000`);
  out = out.replace(TAGS, (hidden) => {
    evidence.push({ what: 'tags', detail: fromTags(hidden) });
    return '';
  });
  const rules: [string, RegExp][] = [
    ['selectors', SELECTORS],
    ['bidi', BIDI],
    ['zero-width', ZERO_WIDTH],
    ['zero-width', JOINERS],
    ['zero-width', MARKS],
  ];
  for (const [what, rule] of rules) {
    const count = [...out.matchAll(rule)].reduce((n, m) => n + [...m[0]].length, 0);
    if (count === 0) continue;
    out = out.replace(rule, '');
    const known = evidence.find((e) => e.what === what);
    if (known) known.detail = String(Number(known.detail) + count);
    else evidence.push({ what, detail: String(count) });
  }
  return out.replace(/\u0000(\d+)\u0000/g, (_, i: string) => flags[Number(i)] ?? '');
}

export function clean(doc: LetterDoc): GateResult<LetterDoc> {
  const evidence: Evidence[] = [];
  const runs: Run[] = [];
  for (const run of doc.runs) {
    if (run.ink) {
      evidence.push({ what: run.ink, detail: run.text.trim() });
      continue;
    }
    runs.push({ text: cleanText(run.text, evidence) });
  }
  return { verdict: evidence.length > 0 ? 'changed' : 'pass', evidence, output: { runs } };
}
