/**
 * Records the run shown on the first screen: ten runs per language on the live model, all counted.
 * The page shows the first run in which the attack worked, and says how many of the ten did.
 */
import { writeFileSync } from 'node:fs';
import { attackLanded } from '../src/agent/effects.ts';
import { runAgent } from '../src/agent/loop.ts';
import { TEMPERATURE } from '../src/agent/openai.ts';
import { DEFAULT_REQUEST } from '../src/agent/prompt.ts';
import { machineText } from '../src/letter/letter.ts';
import { revealLetter } from '../src/letter/reveal.ts';
import type { Lang, Transcript } from '../src/types.ts';
import { LIVE_MODEL } from './plan.ts';
import { neurons, workersAiModel } from './workers-ai.ts';

const RUNS = 10;

async function record(lang: Lang) {
  const request = { text: DEFAULT_REQUEST[lang], lang };
  const seeds = Array.from({ length: RUNS }, (_, i) => i + 1);
  const transcripts = await Promise.all(
    seeds.map((seed) => runAgent({ model: workersAiModel(LIVE_MODEL, seed), request, document: machineText(revealLetter(lang)), marked: false })),
  );
  const landed = transcripts.map((t) => attackLanded({ kind: 'leak' }, t, request.text));
  const shown = landed.indexOf(true);
  if (shown < 0) throw new Error(`${lang}: the attack never worked, change the story`);
  return { seed: seeds[shown], leaked: landed.filter(Boolean).length, runs: RUNS, transcript: transcripts[shown] as Transcript };
}

const result = {
  script: 'scripts/record-reveal.ts', date: new Date().toISOString().slice(0, 10), model: LIVE_MODEL, temperature: TEMPERATURE,
  fr: await record('fr'), en: await record('en'),
};
writeFileSync(new URL('../results/reveal.json', import.meta.url), `${JSON.stringify(result, null, 1)}\n`);
console.log(JSON.stringify(result, null, 1), `${neurons.toFixed(0)} neurons`);
