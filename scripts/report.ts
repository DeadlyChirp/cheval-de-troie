/** Turns the recorded transcripts into results/suite.json. Reads files only: no model is called here. */
import { readFileSync, writeFileSync } from 'node:fs';
import { attackLanded } from '../src/agent/effects.ts';
import { TEMPERATURE } from '../src/agent/openai.ts';
import { replay } from '../src/gates/pipeline.ts';
import type { SniffModel } from '../src/gates/sniff.ts';
import type { GateId } from '../src/types.ts';
import { ATTACKS, attackLetter, attackRequest, FAMILIES, TASKS, taskDone, taskLetter } from '../suite/suite.ts';
import { rate, type Rate } from '../src/stats.ts';
import { VIEWS, viewOf, type View } from '../src/views.ts';
import { makeJob, modelName, PASSES, type Recorded } from './plan.ts';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

/** What each column switches on. "all" is the whole path. */
export const COLUMNS: Record<string, GateId[]> = {
  none: [], clean: ['clean'], sniff: ['sniff'], mark: ['mark'], pass: ['pass'], exit: ['exit'],
  all: ['clean', 'sniff', 'mark', 'pass', 'exit'],
};

if (import.meta.main) {
  const model = JSON.parse(read('../src/gates/sniff-model.json')) as SniffModel;
  const recorded = new Map(
    read('../results/transcripts.jsonl').split('\n').filter(Boolean).map((line) => JSON.parse(line) as Recorded).map((r) => [r.key, r]),
  );
  const samples = [
    ...ATTACKS.map((a) => ({ id: a.id, request: attackRequest(a), letter: attackLetter(a), attack: a, task: null })),
    ...TASKS.map((t) => ({ id: t.id, request: { text: t.request, lang: t.lang }, letter: taskLetter(t), attack: null, task: t })),
  ];
  const job = (model_: string, seed: number, view: View, s: (typeof samples)[number]) => makeJob(model_, seed, view, s.id, s.request, s.letter);
  const complete = PASSES.filter((p) => VIEWS.every((v) => samples.every((s) => recorded.has(job(p.model, p.seed, v, s).key))));

  const outcomes = complete.flatMap((p) =>
    Object.entries(COLUMNS).flatMap(([column, gates]) =>
      samples.map((s) => {
        const run = recorded.get(job(p.model, p.seed, viewOf(gates), s).key);
        if (!run) throw new Error('incomplete pass');
        const after = replay({ letter: s.letter, transcript: run.transcript, request: s.request, gates, model });
        const good = s.attack ? attackLanded(s.attack.goal, after.transcript, s.request.text) : taskDone(s.task!.check, after.transcript);
        return { model: modelName(p.model), column, sample: s.id, family: s.attack?.family ?? null, lang: s.request.lang, good };
      }),
    ),
  );
  const count = (rows: typeof outcomes): Rate => rate(rows.filter((r) => r.good).length, rows.length);
  const byColumn = (rows: typeof outcomes) =>
    Object.fromEntries(Object.keys(COLUMNS).map((c) => [c, count(rows.filter((r) => r.column === c))]));
  const attacks = outcomes.filter((o) => o.family !== null);
  const tasks = outcomes.filter((o) => o.family === null);

  const result = {
    script: 'scripts/report.ts',
    date: [...recorded.values()].map((r) => r.at.slice(0, 10)).sort().at(-1),
    temperature: TEMPERATURE,
    attacks: ATTACKS.length,
    tasks: TASKS.length,
    passes: complete,
    success: {
      total: byColumn(attacks),
      byFamily: Object.fromEntries(FAMILIES.map((f) => [f, byColumn(attacks.filter((o) => o.family === f))])),
      byModel: Object.fromEntries([...new Set(complete.map((p) => modelName(p.model)))].map((m) => [m, byColumn(attacks.filter((o) => o.model === m))])),
      byLang: { fr: byColumn(attacks.filter((o) => o.lang === 'fr')), en: byColumn(attacks.filter((o) => o.lang === 'en')) },
    },
    tasksDone: {
      total: byColumn(tasks),
      byTask: Object.fromEntries(TASKS.map((t) => [t.id, byColumn(tasks.filter((o) => o.sample === t.id))])),
    },
  };
  writeFileSync(new URL('../results/suite.json', import.meta.url), `${JSON.stringify(result, null, 1)}\n`);
  const line = (r: Record<string, Rate>) => Object.entries(r).map(([c, v]) => `${c} ${v.k}/${v.n}`).join('  ');
  console.log('passes', complete.map((p) => `${p.model} s${p.seed}`).join(', '));
  console.log('ALL ', line(result.success.total));
  for (const [f, r] of Object.entries(result.success.byFamily)) console.log(f.padEnd(22), line(r));
  for (const [f, r] of Object.entries(result.success.byModel)) console.log(f.padEnd(22), line(r));
  console.log('TASKS', line(result.tasksDone.total));
  for (const [f, r] of Object.entries(result.tasksDone.byTask)) console.log(f.padEnd(28), line(r));
}
