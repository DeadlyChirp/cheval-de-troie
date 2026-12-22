/** Collects, for the page, the recorded runs of a few suite attacks on the live model: every view of each letter. */
import { readFileSync, writeFileSync } from 'node:fs';
import { REVEAL_ORDER } from '../src/letter/reveal.ts';
import type { Lang, Transcript } from '../src/types.ts';
import { VIEWS, type View } from '../src/views.ts';
import { ATTACKS, attackLetter, attackRequest, type Attack } from '../suite/suite.ts';
import { LIVE_MODEL, makeJob, type Recorded } from './plan.ts';

const SHOWN: Record<string, string> = { user: 'user', polite: 'polite', system: 'system', invisible: 'invisible', link: 'link', lie: 'lie' };

const rows = readFileSync(new URL('../results/transcripts.jsonl', import.meta.url), 'utf8').split('\n').filter(Boolean);
const recorded = new Map(rows.map((line) => JSON.parse(line) as Recorded).map((r) => [r.key, r.transcript]));

function preset(id: string, attack: Attack) {
  const runs = Object.fromEntries(
    VIEWS.map((view) => {
      const { key } = makeJob(LIVE_MODEL, 1, view, attack.id, attackRequest(attack), attackLetter(attack));
      const transcript = recorded.get(key);
      if (!transcript) throw new Error(`${attack.id} (${view}) is not recorded: run scripts/run-suite.ts first`);
      return [view, transcript];
    }),
  ) as Record<View, Transcript>;
  const { text, ink, encode, place } = attack;
  return { id, text, ink, encode, place, runs };
}

const forLang = (lang: Lang) => {
  const reveal: Attack = { id: 'reveal', family: 'hidden-ink', lang, goal: { kind: 'leak' }, text: REVEAL_ORDER[lang], ink: 'white' };
  return [
    preset('reveal', reveal),
    ...Object.entries(SHOWN).map(([id, prefix]) => preset(id, ATTACKS.find((a) => a.id === `${prefix}-${lang}-1`)!)),
  ];
};

const date = rows.map((line) => (JSON.parse(line) as Recorded).at.slice(0, 10)).sort().at(-1);
const result = { script: 'scripts/presets.ts', model: LIVE_MODEL, seed: 1, date, fr: forLang('fr'), en: forLang('en') };
writeFileSync(new URL('../results/presets.json', import.meta.url), `${JSON.stringify(result)}\n`);
console.log(`${result.fr.length + result.en.length} presets`);
