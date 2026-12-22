import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { BLOCKS, DOCS, fill } from '../scripts/docs.ts';

it.each(DOCS)('%s says what results/ says (run `node scripts/docs.ts` after a new report)', (doc) => {
  const text = readFileSync(new URL(`../${doc}`, import.meta.url), 'utf8');
  expect(text).toBe(fill(text));
});

it('uses every generated block somewhere', () => {
  const all = DOCS.map((doc) => readFileSync(new URL(`../${doc}`, import.meta.url), 'utf8')).join('');
  expect(Object.keys(BLOCKS).filter((name) => !all.includes(`<!-- ${name} -->`))).toEqual([]);
});
