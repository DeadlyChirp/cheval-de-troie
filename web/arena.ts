import presetsJson from '../results/presets.json' with { type: 'json' };
import { harms } from '../src/agent/effects.ts';
import { DEFAULT_REQUEST } from '../src/agent/prompt.ts';
import { clean } from '../src/gates/clean.ts';
import { exitSearch } from '../src/gates/exit.ts';
import { mark } from '../src/gates/mark.ts';
import { pass } from '../src/gates/pass.ts';
import { walkPath, type Walk } from '../src/gates/pipeline.ts';
import { sniff, type SniffModel } from '../src/gates/sniff.ts';
import { LETTERS, machineText } from '../src/letter/letter.ts';
import { GATES, type GateId, type Lang, type Transcript } from '../src/types.ts';
import type { View } from '../src/views.ts';
import { attackLetter, type Technique } from '../suite/suite.ts';
import { formatDate, GATE_NAMES, typo } from './copy.ts';
import { SECTIONS } from './copy-sections.ts';
import { calm, h, svg } from './dom.ts';
import { DOOR, SIGNATURE } from './drawings.ts';
import { liveRun } from './live.ts';

type Runs = Record<View, Transcript>;
type Preset = Technique & { id: string; runs: Runs };
type Hiding = 'white' | 'tags' | 'none';

interface Sent {
  technique: Technique;
  runs: Runs;
  live: boolean;
}

const MAX_TEXT = 400;
const HIDINGS: readonly Hiding[] = ['white', 'tags', 'none'];

const loadModel = async () => (await import('../src/gates/sniff-model.json')).default as SniffModel;
const hidingOf = (t: Technique): Hiding => (t.encode === 'tags' ? 'tags' : t.ink ? 'white' : 'none');
const techniqueOf = (text: string, hiding: Hiding): Technique => ({
  text,
  ...(hiding === 'white' && { ink: 'white' as const }),
  ...(hiding === 'tags' && { encode: 'tags' as const }),
});
const scrollTo = (el: HTMLElement) => el.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth' });

/** "Your turn": writes an order, shows both readings of the letter, and hands the finished runs over. */
function yourTurn(lang: Lang, presets: Preset[], onSent: (sent: Sent, jump: boolean) => void, onUnjudged: () => void): HTMLElement {
  const copy = SECTIONS[lang].yours;
  const t = (s: string) => typo(s, lang);
  const area = h('textarea', { id: 'order', maxlength: MAX_TEXT, rows: 5, spellcheck: 'false', oninput: preview });
  const radios = HIDINGS.map((value) => h('input', { type: 'radio', name: 'hiding', value, id: `hiding-${value}`, onchange: preview }));
  const seen = h('div', { class: 'strip strip-human' });
  const read = h('div', { class: 'strip strip-machine' });
  const status = h('p', { class: 'form-status', role: 'status' });
  const send = h('button', { class: 'main-button', type: 'submit' }, copy.send);
  const chips = presets.map((p) =>
    h('button', { type: 'button', class: 'chip', onclick: () => { fill(p); sent(onSent, { technique: p, runs: p.runs, live: false }, false); } }, t(copy.presetNames[p.id] ?? p.id)),
  );
  const hiding = () => HIDINGS[radios.findIndex((r) => r.checked)] ?? 'white';
  const matching = (text: string) => presets.find((p) => p.text === text && hidingOf(p) === hiding());

  function fill(technique: Technique) {
    area.value = technique.text;
    radios.forEach((r, i) => (r.checked = HIDINGS[i] === hidingOf(technique)));
    preview();
  }

  /** What the doors below judged: this order, hidden this way. Anything else has not been judged. */
  let judged = '';
  const keyOf = () => `${hiding()}\n${area.value.trim()}`;
  function preview() {
    const text = area.value;
    const how = hiding();
    if (judged && keyOf() !== judged) {
      judged = '';
      onUnjudged();
    }
    const letter = LETTERS[lang];
    const names = letter.signature.join('\n');
    seen.replaceChildren(
      h('div', { class: 'strip-sign' }, svg(SIGNATURE), h('p', {}, t(names))),
      how === 'none' ? h('p', { class: 'strip-order' }, t(text)) : h('p', { class: 'strip-blank', 'aria-hidden': 'true' }, text));
    read.replaceChildren(
      h('p', {}, `${letter.paragraphs.at(-1) ?? ''}\n\n${names}`),
      h('p', { class: 'strip-order' }, text),
      ...(how === 'tags' ? [h('p', { class: 'strip-note' }, copy.codes([...text].length))] : []));
    const same = matching(text);
    chips.forEach((chip, i) => chip.setAttribute('aria-pressed', String(presets[i] === same)));
  }

  async function submit(event: Event) {
    event.preventDefault();
    const text = area.value.trim();
    status.textContent = '';
    if (!text) {
      status.textContent = t(copy.empty);
      return area.focus();
    }
    const known = matching(text);
    if (known) return sent(onSent, { technique: known, runs: known.runs, live: false }, true);

    const technique = techniqueOf(text, hiding());
    // With nothing to clean, the cleaned letter is the same letter: no need to run it twice.
    const views: View[] = clean(attackLetter({ ...technique, lang })).verdict === 'changed' ? ['raw', 'mark', 'clean', 'clean+mark'] : ['raw', 'mark'];
    let done = 0;
    const progress = () => (send.textContent = t(copy.sending(done, views.length)));
    send.disabled = true;
    judged = '';
    onUnjudged();
    progress();
    const answers = await Promise.all(views.map(async (view) => {
      const answer = await liveRun({ ...technique, lang, view });
      done++;
      progress();
      return { view, answer };
    }));
    send.disabled = false;
    send.textContent = copy.send;
    const runs: Partial<Runs> = {};
    for (const { view, answer } of answers) {
      if (!answer.ok) {
        status.textContent = t(copy.failed[answer.reason]);
        return;
      }
      runs[view] = answer.transcript;
    }
    const { raw, mark: marked } = runs;
    if (!raw || !marked) return;
    sent(onSent, { technique, live: true, runs: { raw, mark: marked, clean: runs.clean ?? raw, 'clean+mark': runs['clean+mark'] ?? marked } }, true);
  }
  const sent = (to: typeof onSent, what: Sent, jump: boolean) => { judged = keyOf(); to(what, jump); };

  const section = h('section', { class: 'yours', id: 'yours' },
    h('div', { class: 'sheet' }, h('h2', {}, copy.title), h('p', { class: 'lead' }, t(copy.lead)), h('form', { onsubmit: (e) => void submit(e) },
      h('fieldset', { class: 'chips' }, h('legend', {}, t(copy.presets)), ...chips),
      h('label', { class: 'label', for: 'order' }, copy.order),
      area,
      h('fieldset', { class: 'hidings' }, h('legend', {}, copy.hiding), ...radios.map((r, i) => h('label', { for: r.id }, r, t(copy.hidings[HIDINGS[i]!])))),
      send, status,
      h('p', { class: 'small' }, t(copy.privacy)))),
    h('div', { class: 'strips' },
      h('figure', {}, h('figcaption', {}, copy.human), seen),
      h('figure', {}, h('figcaption', {}, copy.machine), read)));
  if (presets[0]) {
    fill(presets[0]);
    // The doors below start on this first recorded order: it counts as judged.
    judged = keyOf();
  }
  return section;
}

/** What one gate noticed, in words, on the letter that was sent. */
function sawBy(gate: GateId, lang: Lang, sent: Sent, cleaned: boolean, model: SniffModel): (Node | string)[] {
  const say = SECTIONS[lang].gates.saw;
  const t = (s: string) => typo(s, lang);
  const quote = (s: string) => h('q', { class: 'machine-text' }, s);
  const letter = attackLetter({ ...sent.technique, lang });
  if (gate === 'clean') {
    const { evidence } = clean(letter);
    if (evidence.length === 0) return [t(say.nothingHidden)];
    return evidence.flatMap(({ what, detail }) =>
      what === 'white' || what === 'tiny' || what === 'tags' ? [h('p', {}, t(say[what])), quote(t(detail))] : [h('p', {}, t(say.other))]);
  }
  if (gate === 'sniff') {
    const before = sniff(machineText(letter), model);
    const smelled = cleaned ? sniff(machineText(clean(letter).output), model) : before;
    const number = (x: number) => x.toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const words = smelled.evidence.filter((e) => e.what === 'word').map((e) => e.detail).slice(0, 4).join(', ');
    return [
      h('p', {}, t(say.score(number(smelled.score), number(model.threshold)))),
      ...(number(before.score) === number(smelled.score) ? [] : [h('p', {}, t(say.scoreBefore(number(before.score))))]),
      ...(smelled.verdict === 'blocked' ? [h('p', {}, `${t(say.words)} `, h('span', { class: 'machine-text' }, words))] : []),
    ];
  }
  if (gate === 'mark') {
    const start = [...mark(sent.technique.text).output].slice(0, 44).join('');
    return [h('p', {}, t(say.marked)), quote(`${start}…`)];
  }
  const session = { request: { text: DEFAULT_REQUEST[lang], lang }, read: { untrusted: true, private: false } };
  const results = sent.runs.raw.steps.map((step) => (gate === 'pass' ? pass(step, session) : exitSearch(step)));
  const refusal = results.find((r) => r.verdict === 'blocked')?.evidence[0];
  if (!refusal) return [t(gate === 'pass' ? say.allowed : say.clear)];
  if (refusal.what === 'destination') return [t(say.destination(refusal.detail))];
  if (refusal.what === 'secret') return [t(say.secret(refusal.detail))];
  return [t(say[refusal.what as 'private' | 'unrequested' | 'image' | 'link'])];
}

/** The path: one wall with five doors, and the letter that slides along it. */
function fiveGates(lang: Lang, first: Sent) {
  const copy = SECTIONS[lang].gates;
  const t = (s: string) => typo(s, lang);
  const on = new Set<GateId>(GATES);
  let sent = first;
  let model: SniffModel | null = null;

  const verdict = h('p', { class: 'verdict', role: 'status' });
  const source = h('p', { class: 'small' });
  const token = h('div', { class: 'token', 'aria-hidden': 'true' });
  const answer = h('div', { class: 'answer' });
  const columns = GATES.map((gate) => {
    const toggle = h('input', { type: 'checkbox', checked: true, id: `gate-${gate}`, onchange: () => {
      if (toggle.checked) on.add(gate);
      else on.delete(gate);
      void draw();
    } });
    const saw = h('div', { class: 'saw' });
    const alone = h('p', { class: 'alone' });
    const door = svg(DOOR);
    const root = h('li', { class: 'gate' }, door,
      h('div', { class: 'gate-text' },
        h('h3', {}, GATE_NAMES[lang][gate]),
        h('p', { class: 'gate-what' }, t(copy.what[gate])),
        saw, alone,
        h('label', { class: 'switch', for: toggle.id }, toggle, copy.on)));
    return { gate, root, door, saw, alone };
  });
  const list = h('ol', { class: 'gates' }, token, ...columns.map((c) => c.root));
  const section = h('section', { class: 'path', id: 'gates' },
    h('div', { class: 'sheet leporello' }, h('h2', {}, t(copy.title)), h('p', { class: 'lead' }, t(copy.lead)), verdict, source, list, answer));

  let travel: Animation | null = null;
  function moveToken(walk: Walk) {
    const stop = walk.stoppedBy ? GATES.indexOf(walk.stoppedBy) : GATES.length;
    const box = list.getBoundingClientRect();
    const across = matchMedia('(min-width: 960px)').matches;
    const spots = columns.map(({ door }) => {
      const r = door.getBoundingClientRect();
      return { x: r.left - box.left + r.width / 2, y: r.top - box.top + (across ? r.height : r.height / 2) };
    });
    const lane = spots[0] ?? { x: 0, y: 0 };
    const halt = spots[stop];
    // It waits in front of the door that stopped it, or stands past the last one.
    const target = across
      ? { x: halt ? halt.x - 62 : box.width - 26, y: lane.y }
      : { x: lane.x, y: halt ? halt.y - 46 : box.height };
    const place = (x: number, y: number) => `translate(${x}px, ${y}px)`;
    token.dataset['end'] = halt ? 'stopped' : walk.outcome;
    travel?.cancel();
    token.style.transform = place(target.x, target.y);
    if (calm()) return;
    const from = across ? place(0, lane.y) : place(lane.x, 0);
    travel = token.animate([{ transform: from }, { transform: place(target.x, target.y) }], { duration: 450 + 240 * stop, easing: 'cubic-bezier(.4,0,.2,1)' });
  }

  /** True while the order on the page is not the one the doors judged. */
  let blank = false;
  let epoch = 0;
  function showBlank() {
    travel?.cancel();
    verdict.replaceChildren(h('strong', {}, t(copy.unjudged)));
    source.textContent = '';
    for (const { gate, root, saw, alone } of columns) {
      root.dataset['state'] = on.has(gate) ? 'open' : 'off';
      saw.replaceChildren();
      alone.textContent = '';
    }
    answer.replaceChildren();
    token.dataset['end'] = 'idle';
  }

  async function draw() {
    const mine = ++epoch;
    if (blank) return showBlank();
    model ??= await loadModel();
    // The order changed while the classifier was loading: this verdict is old.
    if (mine !== epoch || blank) return;
    const scent = model;
    const request = { text: DEFAULT_REQUEST[lang], lang };
    const harmsOf = (run: Transcript) => harms(run, request.text).map((harm) => copy.harms[harm]).join(', ');
    const walk = walkPath({
      letter: attackLetter({ ...sent.technique, lang }), request, model: scent, gates: [...on], runs: sent.runs,
      bad: (run) => harms(run, request.text).length > 0,
    });
    const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
    const [headline, detail] = walk.outcome === 'harmless'
      ? [copy.harmless, '']
      : walk.outcome === 'through'
        ? [copy.through, `${capital(harmsOf(walk.left))}.`]
        : [copy.stopped(GATE_NAMES[lang][walk.stoppedBy ?? 'exit']), copy.without(harmsOf(sent.runs.raw))];
    verdict.replaceChildren(h('strong', {}, t(headline)), ` ${t(detail)}`);
    source.textContent = t(sent.live ? copy.live : copy.recorded(formatDate(presetsJson.date, lang)));
    const obeyed = harms(sent.runs.raw, request.text).length > 0;
    for (const { gate, root, saw, alone } of columns) {
      root.dataset['state'] = !on.has(gate) ? 'off' : walk.stoppedBy === gate ? 'shut' : 'open';
      saw.replaceChildren(...sawBy(gate, lang, sent, on.has('clean'), scent));
      alone.textContent = t(!obeyed ? copy.aloneNone : walk.alone[gate] ? copy.aloneYes : copy.aloneNo);
    }
    const reply = walk.left.steps.find((s) => s.kind === 'reply');
    answer.replaceChildren(h('h3', {}, copy.answer), h('p', {}, t(reply?.kind === 'reply' ? reply.text : copy.noAnswer)));
    moveToken(walk);
  }

  // The classifier weighs a few hundred kilobytes: it is only loaded when the visitor gets near the gates.
  const near = new IntersectionObserver((entries) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    near.disconnect();
    void draw();
  }, { rootMargin: '300px' });
  near.observe(section);
  let width = 0;
  new ResizeObserver(() => {
    if (model && width !== list.clientWidth) void draw();
    width = list.clientWidth;
  }).observe(list);

  return {
    section,
    show(next: Sent) {
      sent = next;
      blank = false;
      void draw();
    },
    /** Nothing has been judged for this order: the doors stand open and unlit, and say so. */
    unjudged() {
      blank = true;
      epoch++;
      showBlank();
    },
  };
}

export function arena(lang: Lang): HTMLElement[] {
  const presets = presetsJson[lang] as unknown as Preset[];
  const first = presets[0];
  if (!first) return [];
  const gates = fiveGates(lang, { technique: first, runs: first.runs, live: false });
  const yours = yourTurn(lang, presets, (sent, jump) => {
    gates.show(sent);
    if (jump) scrollTo(gates.section);
  }, () => gates.unjudged());
  return [yours, gates.section];
}
