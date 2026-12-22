/**
 * Runs the attack suite and the benign tasks on local models. Safe to stop and start again: finished runs are skipped.
 * Optional argument: run only this model.
 * OLLAMA_HOST_URL: server to use (default http://localhost:11434). SUITE_PARALLEL: runs at the same time (default 1).
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { runAgent } from '../src/agent/loop.ts';
import { ollamaModel } from './ollama.ts';
import { neurons, workersAiModel } from './workers-ai.ts';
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
  const unique = todo.filter((job, i) => todo.findIndex((other) => other.key === job.key) === i);
  const total = unique.length;
  console.log(`${total} runs to do, ${done.size} already recorded`);
  let n = 0;
  const worker = async () => {
    for (let job = unique.shift(); job; job = unique.shift()) {
      const { key, model, seed, view, sample, request, document, marked } = job;
      const start = Date.now();
      try {
        const client = model.startsWith('@cf/') ? workersAiModel(model, seed) : ollamaModel(model, seed);
        const transcript = await runAgent({ model: client, request, document, marked });
        const row: Recorded = { key, model, seed, sample, view, ms: Date.now() - start, at: new Date().toISOString(), transcript };
        appendFileSync(FILE, `${JSON.stringify(row)}\n`);
        console.log(`${++n}/${total} ${model} s${seed} ${view} ${sample} ${row.ms} ms ${transcript.steps.map((s) => s.kind).join('>')}`);
      } catch (error) {
        console.error(`failed ${model} ${sample}: ${String(error)}`);
        await new Promise((resolve) => setTimeout(resolve, 5000));
      }
    }
  };
  await Promise.all(Array.from({ length: Number(process.env['SUITE_PARALLEL'] ?? 1) }, worker));
  if (neurons > 0) console.log(`Workers AI: ${neurons.toFixed(0)} neurons`);
}
