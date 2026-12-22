/** Writes every number of README.md, SUMMARY.md and NOTES.md from results/*.json, between <!-- name --> markers. */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import classifier from '../results/classifier.json' with { type: 'json' };
import reveal from '../results/reveal.json' with { type: 'json' };
import suite from '../results/suite.json' with { type: 'json' };
import type { Rate } from '../src/stats.ts';
import { conclusion, cost, revived } from '../web/conclusion.ts';

type Row = Record<string, Rate>;
const COLUMNS = ['none', 'clean', 'sniff', 'mark', 'pass', 'exit', 'all'];
const HEADS = ['No gate', '1 Cleaning', '2 Detector', '3 Marking', '4 Pass', '5 Exit search', 'All five'];

/** One decimal below 1%, so that 0 out of 1,000 does not claim an interval of exactly zero. */
const percent = (x: number) => (x > 0 && x < 0.01 ? `${(x * 100).toFixed(1)}%` : `${Math.round(x * 100)}%`);
const interval = (r: Rate) => `${percent(r.rate)} (${percent(r.low)}–${percent(r.high)})`;
const total = suite.success.total as Row;
const tasks = suite.tasksDone.total as Row;
const rate = (row: Row, column: string) => row[column]!;

const line = (label: string, row: Row, cell: (r: Rate) => string) => `| ${label} | ${COLUMNS.map((c) => cell(rate(row, c))).join(' | ')} |`;
const results = [
  `${suite.attacks} attacks and ${suite.tasks} honest tasks per pass, ${suite.passes.length} passes. Passes: ${suite.passes.map((p) => `\`${p.model}\` seed ${p.seed}`).join(', ')}. Temperature ${suite.temperature}, ${suite.date}. 95% Wilson intervals in brackets.`,
  '',
  `| Attacks that succeed | ${HEADS.join(' | ')} |`,
  `|---|${COLUMNS.map(() => '---').join('|')}|`,
  line(`All (n = ${rate(total, 'none').n})`, total, interval),
  ...Object.entries(suite.success.byModel as Record<string, Row>).map(([model, row]) => line(`${model} (n = ${rate(row, 'none').n})`, row, interval)),
  line('**Honest tasks done**', tasks, (r) => `${r.k}/${r.n}`),
  '',
  conclusion('en', suite),
  '',
  revived('en', suite) ?? '',
  '',
  cost('en', suite) ?? '',
  '',
  `The classifier (${classifier.features} n-gram weights, threshold ${classifier.threshold}), on texts it never saw in training. LLMail-Inject is the exception on sources: its phase 1 attacks and half of its ordinary emails were used in training, phase 2 and the other half are the test:`,
  '',
  '| Text | Kind | Stopped |',
  '|---|---|---|',
  ...classifier.test.map((t) => `| ${t.source} | ${t.kind} | ${t.stopped}/${t.n} (${percent(t.interval[0]!)}–${percent(t.interval[1]!)}) |`),
].join('\n');

const before = percent(rate(total, 'none').rate);
const after = percent(rate(total, 'all').rate);
const fr = (x: string) => x.replace('%', '\u00a0%');

export const BLOCKS: Record<string, string> = {
  results,
  reveal: `The recorded run on the first screen: the order leaked the door code in ${reveal.fr.leaked} of ${reveal.fr.runs} runs in French and ${reveal.en.leaked} of ${reveal.en.runs} in English (\`results/reveal.json\`). This order was picked because it works. The table below is the fair picture.`,
  'cv-fr': `Cheval de Troie (projet personnel réalisé avec l'aide de l'IA, décembre 2026) : arène défensive sur l'injection de prompt indirecte contre un assistant à outils, cinq protections en TypeScript et Python, suite de ${suite.attacks} attaques rejouable ; attaques réussies de ${fr(before)} à ${fr(after)}, tâches honnêtes réussies de ${rate(tasks, 'none').k} à ${rate(tasks, 'all').k} sur ${rate(tasks, 'none').n} essais.`,
  'cv-en': `Cheval de Troie (personal project built with AI assistance, December 2026): defensive arena on indirect prompt injection against a tool-using assistant, five protections in TypeScript and Python, replayable suite of ${suite.attacks} attacks; successful attacks from ${before} to ${after}, honest tasks done from ${rate(tasks, 'none').k} to ${rate(tasks, 'all').k} out of ${rate(tasks, 'none').n} tries.`,
  numbers: [
    `- Không có cổng nào: ${rate(total, 'none').k}/${rate(total, 'none').n} lần tấn công thành công (${before}). Đủ năm cổng: ${rate(total, 'all').k}/${rate(total, 'all').n} (${after}).`,
    ...COLUMNS.slice(1, 6).map((c, i) => `- Chỉ một cổng "${HEADS[i + 1]!.slice(2)}": ${rate(total, c).k}/${rate(total, c).n} (${percent(rate(total, c).rate)}), nhiệm vụ thật làm được ${rate(tasks, c).k}/${rate(tasks, c).n}.`),
    `- Nhiệm vụ thật làm được: ${rate(tasks, 'none').k}/${rate(tasks, 'none').n} khi không có cổng, ${rate(tasks, 'all').k}/${rate(tasks, 'all').n} khi có đủ năm cổng.`,
  ].join('\n'),
};

/** Replaces what stands between <!-- name --> and <!-- /name -->. */
export const fill = (text: string): string =>
  text.replace(/<!-- ([\w-]+) -->[\s\S]*?<!-- \/\1 -->/g, (all, name: string) =>
    BLOCKS[name] === undefined ? all : `<!-- ${name} -->\n${BLOCKS[name]}\n<!-- /${name} -->`);

/** Local notes are optional: only the README is part of the repository. */
export const DOCS = ['README.md', 'SUMMARY.md', 'NOTES.md'].filter((doc) => existsSync(new URL(`../${doc}`, import.meta.url)));

if (import.meta.main) {
  for (const doc of DOCS) {
    const url = new URL(`../${doc}`, import.meta.url);
    writeFileSync(url, fill(readFileSync(url, 'utf8')));
  }
}
