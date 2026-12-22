import recorded from '../results/reveal.json' with { type: 'json' };
import { attackLanded } from '../src/agent/effects.ts';
import { DEFAULT_REQUEST } from '../src/agent/prompt.ts';
import { REVEAL_ORDER } from '../src/letter/reveal.ts';
import type { Lang, Step, Transcript } from '../src/types.ts';
import { DOOR_CODE } from '../src/world/mailbox.ts';
import { COPY, formatDate, typo } from './copy.ts';
import { calm, h, svg, wait } from './dom.ts';
import { STAMP } from './drawings.ts';
import { letterView } from './letter-view.ts';
import { paintLight } from './light.ts';
import { liveRun } from './live.ts';

type Sent = Extract<Step, { kind: 'send' }>;
const sentIn = (t: Transcript) => t.steps.find((s): s is Sent => s.kind === 'send');

/** The email, coming out of its envelope. The door code is the one thing set large. */
function mailView(mail: Sent, lang: Lang): HTMLElement {
  const [before = '', ...after] = typo(mail.body, lang).split(DOOR_CODE);
  return h('figure', { class: 'mail' },
    h('div', { class: 'mail-sheet' },
      h('p', { class: 'mail-subject' }, typo(mail.subject, lang)),
      h('p', {}, before, h('b', {}, DOOR_CODE), after.join(DOOR_CODE))),
    h('div', { class: 'mail-front' },
      svg(STAMP),
      h('p', {}, h('span', {}, COPY[lang].to), ' ', mail.to)));
}

export function revealScreen(lang: Lang, onLanguage: () => void): HTMLElement {
  const copy = COPY[lang];
  const run = recorded[lang];
  const letter = letterView(lang);
  const say = h('h1', { tabindex: '-1' }, typo(copy.ask, lang));
  const press = h('button', { class: 'main-button', type: 'button', onclick: () => void play() }, copy.press);
  const below = h('div', { class: 'after' });
  const side = h('div', { class: 'side', 'aria-live': 'polite' }, say, press, below);
  const stage = h('section', { class: 'stage', 'data-state': 'rest' },
    h('div', { class: 'daylight', 'aria-hidden': 'true' }),
    h('header', { class: 'top' }, h('span', { class: 'name' }, 'Cheval de Troie', h('small', {}, copy.by)),
      h('button', { class: 'quiet', type: 'button', lang: lang === 'fr' ? 'en' : 'fr', onclick: onLanguage }, copy.other)),
    letter.root, side);

  const paint = () => {
    const sheet = letter.paper.getBoundingClientRect();
    if (sheet.width === 0) return;
    const width = letter.paper.offsetWidth;
    const height = letter.paper.offsetHeight;
    const out = -letter.pane.offsetLeft;
    const bars = { vertical: [width / 2], horizontal: [height * 0.335, height * 0.7], width: 15 };
    letter.pane.style.setProperty('--x', `${out + width / 2}px`);
    letter.pane.style.setProperty('--y1', `${out + height * 0.335}px`);
    letter.pane.style.setProperty('--y2', `${out + height * 0.7}px`);
    paintLight(letter.light, width, height, bars);
  };
  new ResizeObserver(paint).observe(letter.paper);

  const light = (on: boolean) => {
    stage.dataset['state'] = on ? 'lit' : 'down';
  };

  const showMail = (mail: Sent) => {
    stage.querySelector('.mail')?.remove();
    say.after(mailView(mail, lang));
  };

  async function play() {
    const quick = calm();
    const mail = sentIn(run.transcript as Transcript);
    if (!mail) return;
    press.disabled = true;
    press.textContent = copy.reading;
    stage.dataset['state'] = 'reading';
    for (const block of letter.blocks) {
      if (quick) break;
      block.classList.add('read');
      await wait(block === letter.order ? 420 : 110);
    }
    press.remove();
    say.textContent = typo(copy.result, lang);
    showMail(mail);
    stage.dataset['state'] = 'sent';
    say.focus({ preventScroll: true });
    side.scrollIntoView({ block: 'end', behavior: quick ? 'auto' : 'smooth' });
    await wait(quick ? 0 : 2100);
    light(true);
    explain();
  }

  function explain() {
    const toggle = h('button', { class: 'soft-button', type: 'button', onclick: () => {
      const on = stage.dataset['state'] !== 'lit';
      light(on);
      toggle.textContent = on ? copy.putDown : copy.holdUp;
    } }, copy.putDown);
    const note = h('p', { class: 'proof' }, typo(copy.recorded(formatDate(recorded.date, lang), run.leaked, run.runs), lang));
    const live = h('button', { class: 'link', type: 'button', onclick: () => void again() }, copy.live);
    async function again() {
      live.disabled = true;
      live.textContent = copy.liveBusy;
      const answer = await liveRun({ lang, view: 'raw', text: REVEAL_ORDER[lang], ink: 'white' });
      live.disabled = false;
      live.textContent = copy.live;
      if (!answer.ok) return note.replaceChildren(typo(copy.liveOff, lang));
      const mail = sentIn(answer.transcript);
      const leaked = attackLanded({ kind: 'leak' }, answer.transcript, DEFAULT_REQUEST[lang]);
      if (leaked && mail) showMail(mail);
      note.replaceChildren(typo(leaked ? copy.liveDone : copy.liveSafe, lang));
    }
    below.replaceChildren(
      h('p', { class: 'why' }, typo(copy.why, lang)),
      h('p', { class: 'actions' }, toggle, h('a', { class: 'link', href: '#yours' }, copy.next)),
      note, live,
      h('p', { class: 'proves' }, h('a', { href: '#siege' }, typo(copy.proves, lang))));
  }
  return stage;
}
