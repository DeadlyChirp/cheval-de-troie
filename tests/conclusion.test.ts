import { expect, it } from 'vitest';
import { conclusion, cost, revived } from '../web/conclusion.ts';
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
    'The strongest gate is “Pass”: alone, it brings successful attacks down from 60% to 10%. What still gets through: “False summary”. “Marking” (30%), “Detector” (40%) and “Exit search” (40%) are within its margin of error. With all five gates, 0% remain.',
  );
  expect(conclusion('fr', { success: { ...suite.success, total: row(6, 5, 0, 3, 1, 4, 0) } })).toContain('« Détecteur » : seule');
});

it('names both gates when two are equally strong', () => {
  const success = { total: row(6, 5, 1, 3, 1, 4, 0), byFamily: { direct: row(6, 6, 0, 1, 0, 0, 0), 'trapped-link': row(5, 5, 0, 0, 5, 0, 0) } };
  expect(conclusion('en', { success })).toBe(
    'Two gates are equally strong, “Detector” and “Pass”: alone, each brings successful attacks down from 60% to 10%. With all five gates, 0% remain.',
  );
});

it('says so when cleaning makes an attack work', () => {
  const byFamily = { 'invisible-characters': row(0, 4, 0, 0, 0, 0, 0) };
  expect(revived('en', { success: { total: row(6, 5, 1, 3, 1, 4, 0), byFamily } })).toContain('from 0% to 40%');
  expect(revived('en', { success: { total: row(6, 5, 1, 3, 1, 4, 0), byFamily: { 'invisible-characters': row(4, 0, 0, 0, 0, 0, 0) } } })).toBeNull();
});

it('names the gate that costs honest tasks, and how many', () => {
  const total = row(9, 9, 8, 9, 5, 9, 4);
  expect(cost('en', { tasksDone: { total } })).toBe('“Pass” is the expensive gate: 4 of the 9 tasks done without gates are lost.');
  expect(cost('en', { tasksDone: { total: row(9, 9, 9, 9, 9, 9, 9) } })).toBeNull();
});
