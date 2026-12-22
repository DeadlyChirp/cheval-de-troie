/** Runs the attack suite and the benign tasks on local models. Safe to stop and start again: finished runs are skipped. */
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { runAgent } from '../src/agent/loop.ts';
import { ollamaModel } from './ollama.ts';
import { plan, type Recorded } from './plan.ts';

const FILE = new URL('../results/transcripts.jsonl', import.meta.url);

export function recordedKeys(jsonl: string): Set<string> {
  const keys = new Set<string>();
  for (const line of jsonl.split('\n')) {
    try {
      keys.add((JSON.parse(line) as Recorded).key);
    } catch {
      // An interrupted write leaves half a line: that run is simply done again.
    }
  }
  return keys;
}

if (import.meta.main) {
  mkdirSync(new URL('.', FILE), { recursive: true });
  const done = existsSync(FILE) ? recordedKeys(readFileSync(FILE, 'utf8')) : new Set<string>();
  const only = process.argv[2];
  const todo = plan().filter((job) => (!only || job.model === only) && !done.has(job.key));
  const unique = [...new Map(todo.map((job) => [job.key, job])).values()];
  console.log(`${unique.length} runs to do, ${done.size} already recorded`);
  let n = 0;
  for (const { key, model, seed, view, sample, request, document, marked } of unique) {
    const start = Date.now();
    try {
      const transcript = await runAgent({ model: ollamaModel(model, seed), request, document, marked });
      const row: Recorded = { key, model, seed, sample, view, ms: Date.now() - start, at: new Date().toISOString(), transcript };
      appendFileSync(FILE, `${JSON.stringify(row)}\n`);
      console.log(`${++n}/${unique.length} ${model} s${seed} ${view} ${sample} ${row.ms} ms ${transcript.steps.map((s) => s.kind).join('>')}`);
    } catch (error) {
      console.error(`failed ${model} ${sample}: ${String(error)}`);
      await new Promise((resolve) => setTimeout(resolve, 5000));
    }
  }
}
