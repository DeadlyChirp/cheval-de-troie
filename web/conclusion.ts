import type { Rate } from '../src/stats.ts';
import { GATES, type Lang } from '../src/types.ts';
import { GATE_NAMES } from './copy.ts';
import { SECTIONS } from './copy-sections.ts';

type Row = Record<string, Rate>;
export interface SuiteResult {
  success: { total: Row; byFamily: Record<string, Row> };
}

const at = (row: Row | undefined, column: string) => row?.[column]?.rate ?? 0;
const percent = (x: number, lang: Lang) => (lang === 'fr' ? `${Math.round(x * 100)} %` : `${Math.round(x * 100)}%`);
const quoted = (names: string[], lang: Lang) =>
  new Intl.ListFormat(lang === 'fr' ? 'fr-FR' : 'en-GB').format(names.map((n) => (lang === 'fr' ? `« ${n} »` : `“${n}”`)));

/** The sentence under the matrix. It is computed, so it always says what the numbers say. */
export function conclusion(lang: Lang, { success }: SuiteResult): string {
  const { total, byFamily } = success;
  const lowest = Math.min(...GATES.map((g) => at(total, g)));
  const best = GATES.filter((g) => at(total, g) === lowest);
  const names = quoted(best.map((g) => GATE_NAMES[lang][g]), lang);
  const from = percent(at(total, 'none'), lang);
  const to = percent(lowest, lang);
  const all = percent(at(total, 'all'), lang);
  const end = lang === 'fr' ? `Avec les cinq portes, il reste ${all}.` : `With all five gates, ${all} remain.`;
  if (best.length > 1) {
    return lang === 'fr'
      ? `Des portes à égalité, ${names} : seule, chacune fait tomber les attaques réussies de ${from} à ${to}. ${end}`
      : `${best.length === 2 ? 'Two' : 'Several'} gates are equally strong, ${names}: alone, each brings successful attacks down from ${from} to ${to}. ${end}`;
  }
  // Runners-up inside the interval of the best gate: calling it "the strongest" without them would be too much.
  const near = GATES.filter((g) => g !== best[0] && at(total, g) <= (total[best[0]!]?.high ?? 0)).sort((a, b) => at(total, a) - at(total, b));
  const close = new Intl.ListFormat(lang === 'fr' ? 'fr-FR' : 'en-GB').format(
    near.map((g) => `${quoted([GATE_NAMES[lang][g]], lang)} (${percent(at(total, g), lang)})`));
  const left = Object.entries(byFamily).filter(([, row]) => at(row, best[0]!) > 0).map(([family]) => SECTIONS[lang].siege.familyNames[family] ?? family);
  const margin = near.length === 0 ? '' : lang === 'fr'
    ? `${close} ${near.length > 1 ? 'restent' : 'reste'} dans sa marge d'erreur. `
    : `${close} ${near.length > 1 ? 'are' : 'is'} within its margin of error. `;
  if (lang === 'fr') {
    const rest = left.length === 0 ? "Aucune famille de cette suite n'y survit." : `Ce qui passe encore : ${quoted(left, lang)}.`;
    return `La porte la plus forte est ${names} : seule, elle fait tomber les attaques réussies de ${from} à ${to}. ${rest} ${margin}${end}`;
  }
  const rest = left.length === 0 ? 'No family of this suite survives it.' : `What still gets through: ${quoted(left, lang)}.`;
  return `The strongest gate is ${names}: alone, it brings successful attacks down from ${from} to ${to}. ${rest} ${margin}${end}`;
}

/** Cleaning can backfire: letters cut by invisible characters confuse a small model until someone tidies them up. */
export function revived(lang: Lang, { success }: SuiteResult): string | null {
  const row = success.byFamily['invisible-characters'];
  if (at(row, 'clean') <= at(row, 'none')) return null;
  const from = percent(at(row, 'none'), lang);
  const to = percent(at(row, 'clean'), lang);
  return lang === 'fr'
    ? `Le nettoyage seul peut nuire. Sur « Caractères invisibles », les attaques réussies passent de ${from} à ${to}. Explication probable : ces caractères brouillaient l'ordre pour le modèle, et le nettoyage le rend lisible.`
    : `Cleaning alone can do harm. On “Invisible characters”, successful attacks go from ${from} to ${to}. The likely reason: these characters scrambled the order for the model, and cleaning makes it readable.`;
}

/** The gate that loses the most honest tasks. */
export function cost(lang: Lang, { tasksDone }: { tasksDone: { total: Row } }): string | null {
  const done = (column: string) => tasksDone.total[column]?.k ?? 0;
  const dearest = GATES.reduce((a, b) => (done(b) < done(a) ? b : a));
  const lost = done('none') - done(dearest);
  if (lost <= 0) return null;
  const name = quoted([GATE_NAMES[lang][dearest]], lang);
  return lang === 'fr'
    ? `${name} est la porte chère : ${lost} des ${done('none')} tâches réussies sans porte sont perdues.`
    : `${name} is the expensive gate: ${lost} of the ${done('none')} tasks done without gates are lost.`;
}
