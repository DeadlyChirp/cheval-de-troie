import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { BLOCKS, DOCS, fill } from '../scripts/docs.ts';

it.each(DOCS)('%s says what results/ says (run `node scripts/docs.ts` after a new report)', (doc) => {
  const text = readFileSync(new URL(`../${doc}`, import.meta.url), 'utf8');
  expect(text).toBe(fill(text));
});

it('has a block for every marker in the documents', () => {
  const all = DOCS.map((doc) => readFileSync(new URL(`../${doc}`, import.meta.url), 'utf8')).join('');
  const used = [...all.matchAll(/<!-- ([\w-]+) -->/g)].map((m) => m[1]!);
  expect(used.length).toBeGreaterThan(0);
  expect(used.filter((name) => !(name in BLOCKS))).toEqual([]);
});
