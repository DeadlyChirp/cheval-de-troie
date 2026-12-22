import recorded from '../results/reveal.json' with { type: 'json' };
import { attackLanded } from '../src/agent/effects.ts';
import { DEFAULT_REQUEST } from '../src/agent/prompt.ts';
import { REVEAL_ORDER } from '../src/letter/reveal.ts';
import type { Lang, Step, Transcript } from '../src/types.ts';
import { DOOR_CODE } from '../src/world/mailbox.ts';
import { COPY, formatDate, typo } from './copy.ts';
import { calm, h, svg, wait } from './dom.ts';
import { STAMP } from './drawings.ts';
import { holdToWindow } from './hold.ts';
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
    const width = letter.paper.offsetWidth;
    const height = letter.paper.offsetHeight;
    if (width === 0) return;
    // The bars of the window, measured from the corner of the sheet when the window stands behind it.
    letter.root.style.setProperty('--bx', `${width / 2}px`);
    letter.root.style.setProperty('--by1', `${height * 0.335}px`);
    letter.root.style.setProperty('--by2', `${height * 0.7}px`);
    paintLight(letter.light, width, height);
  };
  new ResizeObserver(paint).observe(letter.paper);

  const light = (on: boolean) => {
    stage.dataset['state'] = on ? 'lit' : 'down';
    toggle.textContent = on ? copy.putDown : copy.holdUp;
  };
  const why = h('p', { class: 'why' });
  const toggle = h('button', { class: 'soft-button', type: 'button', onclick: () => {
    if (stage.dataset['state'] === 'held') hold.align();
    else light(stage.dataset['state'] !== 'lit');
  } });
  letter.grip.setAttribute('aria-label', copy.lightName);
  const hold = holdToWindow(letter, {
    taken() {
      stage.dataset['state'] = 'held';
      toggle.textContent = copy.whole;
    },
    found: () => why.replaceChildren(typo(copy.why, lang)),
    aligned() {
      why.replaceChildren(typo(copy.why, lang));
      light(true);
    },
  });

  const showMail = (mail: Sent) => {
    stage.querySelector('.mail')?.remove();
    say.after(mailView(mail, lang));
  };

  /** `skip` opens the page at the light, without the reading: the address `?scene=light`. */
  async function play(skip = false) {
    const quick = calm() || skip;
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
    // Everything takes its place now, unseen: when the light comes, nothing moves.
    explain();
    stage.dataset['state'] = 'sent';
    say.focus({ preventScroll: true });
    why.scrollIntoView({ block: 'nearest', behavior: quick ? 'auto' : 'smooth' });
    // The first touch on the letter ends the wait.
    const touched = new Promise<void>((resolve) => letter.root.addEventListener('pointerdown', () => resolve(), { once: true }));
    await Promise.race([wait(quick ? 0 : 2100), touched]);
    if (calm()) {
      why.replaceChildren(typo(copy.why, lang));
      return light(true);
    }
    why.replaceChildren(typo(copy.pull, lang));
    toggle.textContent = copy.whole;
    stage.dataset['state'] = 'held';
    hold.begin();
  }

  function explain() {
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
      why,
      h('p', { class: 'actions' }, toggle, h('a', { class: 'link', href: '#yours' }, copy.next)),
      note, live,
      h('p', { class: 'proves' }, h('a', { href: '#siege' }, typo(copy.proves, lang))));
  }
  // Once the stage is in the page. A timer and not a frame: a tab in the background draws no frame.
  if (new URLSearchParams(location.search).get('scene') === 'light') setTimeout(() => void play(true));
  return stage;
}
