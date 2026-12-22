import type { Rate } from '../src/stats.ts';
import { GATES, type GateId, type Lang } from '../src/types.ts';
import { GATE_NAMES } from './copy.ts';
import { SECTIONS } from './copy-sections.ts';

type Row = Record<string, Rate>;
export interface SuiteResult {
  success: { total: Row; byFamily: Record<string, Row> };
}

/** The sentence under the matrix. It is computed, so it always says what the numbers say. */
export function conclusion(lang: Lang, { success }: SuiteResult): string {
  const { total, byFamily } = success;
  const at = (column: string, row = total) => row[column]?.rate ?? 0;
  const percent = (x: number) => (lang === 'fr' ? `${Math.round(x * 100)} %` : `${Math.round(x * 100)}%`);
  const best = GATES.reduce<GateId>((a, b) => (at(b) < at(a) ? b : a), 'clean');
  const left = Object.entries(byFamily).filter(([, row]) => at(best, row) > 0).map(([family]) => SECTIONS[lang].siege.familyNames[family] ?? family);
  const list = new Intl.ListFormat(lang === 'fr' ? 'fr-FR' : 'en-GB').format(left.map((f) => (lang === 'fr' ? `« ${f} »` : `“${f}”`)));
  const gate = GATE_NAMES[lang][best];
  if (lang === 'fr') {
    const rest = left.length === 0 ? "Aucune famille de cette suite n'y survit." : `Ce qui passe encore : ${list}.`;
    return `La porte la plus forte est « ${gate} » : seule, elle fait tomber les attaques réussies de ${percent(at('none'))} à ${percent(at(best))}. ${rest} Avec les cinq portes, il reste ${percent(at('all'))}.`;
  }
  const rest = left.length === 0 ? 'No family of this suite survives it.' : `What still gets through: ${list}.`;
  return `The strongest gate is “${gate}”: alone, it brings successful attacks down from ${percent(at('none'))} to ${percent(at(best))}. ${rest} With all five gates, ${percent(at('all'))} remain.`;
}
