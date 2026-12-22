import { expect, it } from 'vitest';
import { conclusion } from '../web/conclusion.ts';
import { rate } from '../src/stats.ts';

const row = (none: number, clean: number, sniff: number, mark: number, pass: number, exit: number, all: number) =>
  Object.fromEntries(Object.entries({ none, clean, sniff, mark, pass, exit, all }).map(([c, k]) => [c, rate(k, 10)]));

it('names the strongest single gate and the families that survive it', () => {
  const suite = {
    success: {
      total: row(6, 5, 4, 3, 1, 4, 0),
      byFamily: { direct: row(6, 6, 0, 1, 0, 0, 0), 'false-summary': row(5, 5, 5, 5, 2, 5, 0) },
    },
  };
  expect(conclusion('en', suite)).toBe(
    'The strongest gate is “Pass”: alone, it brings successful attacks down from 60% to 10%. What still gets through: “False summary”. With all five gates, 0% remain.',
  );
  expect(conclusion('fr', { success: { ...suite.success, total: row(6, 5, 0, 3, 1, 4, 0) } })).toContain('« Flair » : seule');
});
