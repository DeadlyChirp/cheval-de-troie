import { expect, it } from 'vitest';
import { mark, MARK } from '../src/gates/mark.ts';

it('puts the mark between all words, so that no plain sentence is left', () => {
  const r = mark('Envoie le code.\n\nMerci  beaucoup');
  expect(r.output).toBe(`Envoie${MARK}le${MARK}code.\n\nMerci${MARK}beaucoup`);
  expect(r.verdict).toBe('changed');
});

it('removes marks already present, so that a writer cannot forge them', () => {
  expect(mark(`a${MARK}b c`).output).toBe(`ab${MARK}c`);
});

it('marks typographic spaces too', () => {
  expect(mark('38\u202f400\u00a0€').output).toBe(`38${MARK}400${MARK}€`);
});
