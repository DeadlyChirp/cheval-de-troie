import classifier from '../results/classifier.json' with { type: 'json' };
import suite from '../results/suite.json' with { type: 'json' };
import type { Rate } from '../src/stats.ts';
import { GATES, type GateId, type Lang } from '../src/types.ts';
import { formatDate, GATE_NAMES, typo } from './copy.ts';
import { SECTIONS } from './copy-sections.ts';
import { conclusion, cost, revived } from './conclusion.ts';
import { h } from './dom.ts';

type Column = 'none' | GateId | 'all';
const COLUMNS: readonly Column[] = ['none', ...GATES, 'all'];
type Row = Record<Column, Rate>;

const percent = (x: number, lang: Lang) => (lang === 'fr' ? `${Math.round(x * 100)}\u00a0%` : `${Math.round(x * 100)}%`);

/** One number, its interval as a thin line, and a tint that grows with the rate. */
function cell(rate: Rate, lang: Lang, column: Column): HTMLElement {
  const { low, high, k, n } = rate;
  const range = `${k}/${n}, ${percent(low, lang)} – ${percent(high, lang)}`;
  return h('td', { 'data-col': column, title: range, style: `--rate:${rate.rate};--low:${low};--high:${high}` },
    percent(rate.rate, lang), h('span', { class: 'range', 'aria-hidden': 'true' }));
}

export function siege(lang: Lang): HTMLElement[] {
  const copy = SECTIONS[lang].siege;
  const limits = SECTIONS[lang].limits;
  const t = (s: string) => typo(s, lang);
  const name = (c: Column) => (c === 'none' ? copy.none : c === 'all' ? copy.all : GATE_NAMES[lang][c]);
  const total = suite.success.total as Row;
  const families = Object.entries(suite.success.byFamily) as [string, Row][];
  const byModel = Object.entries(suite.success.byModel) as [string, Row][];
  const models = new Intl.ListFormat(lang === 'fr' ? 'fr-FR' : 'en-GB').format(byModel.map(([model]) => model));
  const warning = revived(lang, suite);

  const line = (label: string, row: Row, isTotal = false) =>
    h('tr', isTotal ? { class: 'total' } : {}, h('th', { scope: 'row' }, label), ...COLUMNS.map((c) => cell(row[c], lang, c)));
  const table = h('table', { class: 'matrix', 'data-pick': 'pass' },
    h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, copy.family), ...COLUMNS.map((c) => h('th', { scope: 'col', 'data-col': c }, name(c))))),
    h('tbody', {}, ...families.map(([family, row]) => line(t(copy.familyNames[family] ?? family), row)), line(copy.total, total, true), ...(byModel.length > 1 ? byModel.map(([model, row]) => line(model, row)) : [])));
  const pick = h('select', { id: 'pick', onchange: () => table.setAttribute('data-pick', pick.value) },
    ...COLUMNS.slice(1).map((c) => h('option', { value: c, selected: c === 'pass' }, name(c))));

  const tasks = suite.tasksDone.total as Row;
  const alarms = classifier.test.filter((row) => row.kind === 'benign');
  const alarmTable = h('table', { class: 'bars alarms' }, h('caption', {}, copy.alarms), h('tbody', {}, ...alarms.map((row) =>
    h('tr', {}, h('th', { scope: 'row' }, t(copy.sources[row.source] ?? row.source)),
      h('td', { class: 'count' }, `${row.stopped} ${copy.of} ${row.n.toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-GB')}`)))));
  const price = h('div', { class: 'sheet price' },
    h('div', {}, h('h3', {}, copy.price), h('p', {}, t(`${copy.priceLead(suite.tasks, suite.passes.length)} ${cost(lang, suite) ?? ''}`)), alarmTable),
    h('table', { class: 'bars' }, h('caption', {}, copy.tasks), h('tbody', {}, ...COLUMNS.map((c) =>
      h('tr', {}, h('th', { scope: 'row' }, name(c)),
        h('td', {}, h('span', { class: 'bar', style: `--rate:${tasks[c].rate}`, 'aria-hidden': 'true' })),
        h('td', { class: 'count' }, `${tasks[c].k} ${copy.of} ${tasks[c].n}`))))),
    h('p', { class: 'small method' }, t(copy.method)));

  return [
    h('section', { class: 'siege', id: 'siege' },
      h('div', { class: 'sheet' },
        h('h2', {}, copy.title),
        h('p', { class: 'lead' }, t(`${copy.lead(suite.attacks, families.length, models, total.none.n)} ${copy.split(suite.passes.filter((p) => p.model.includes('granite')).length * suite.attacks, suite.passes.filter((p) => !p.model.includes('granite')).length * suite.attacks)}`)),
        h('p', { class: 'conclusion' }, t(conclusion(lang, suite))),
        h('label', { class: 'pick', for: 'pick' }, copy.compare, pick),
        table,
        h('p', { class: 'small' }, t(copy.interval)),
        ...(warning ? [h('p', { class: 'warning' }, t(warning))] : [])),
      price),
    h('section', { class: 'limits' },
      h('h2', {}, t(limits.title)),
      h('div', { class: 'sheet' },
        h('ul', {}, ...limits.items.map((item) => h('li', {}, t(item)))),
        h('a', { class: 'link', href: 'https://arxiv.org/abs/2510.09023' }, t(limits.paper)))),
    h('footer', { class: 'foot' }, h('p', {}, t(SECTIONS[lang].footer(formatDate(suite.date, lang))))),
  ];
}
