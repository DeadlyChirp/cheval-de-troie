import { LETTERS } from '../src/letter/letter.ts';
import { REVEAL_ORDER } from '../src/letter/reveal.ts';
import type { Lang } from '../src/types.ts';
import { typo } from './copy.ts';
import { h, svg } from './dom.ts';
import { EMBLEM, SIGNATURE } from './drawings.ts';

const lines = (texts: string[]) => texts.flatMap((t, i) => (i === 0 ? [t] : [h('br'), t]));

/**
 * The letter as a real document: the hidden order is an ordinary paragraph after the signature,
 * in the colour of the paper. Select the page and it shows.
 */
export function letterView(lang: Lang) {
  const l = LETTERS[lang];
  const t = (s: string) => typo(s, lang);
  const [greeting, ...rest] = l.paragraphs;
  const blocks = [
    h('header', { class: 'letterhead' },
      svg(EMBLEM),
      h('div', {}, h('strong', {}, t(l.association)), h('span', {}, t(l.address)), h('span', {}, t(l.status)))),
    h('div', { class: 'letter-to' },
      h('p', { class: 'place' }, t(l.place)),
      h('p', { class: 'recipient' }, ...lines(l.recipient.map(t)))),
    h('p', { class: 'subject' }, t(l.subject)),
    h('p', {}, t(greeting ?? '')),
    ...rest.map((p) => h('p', {}, t(p))),
    h('div', { class: 'signature' }, svg(SIGNATURE), h('p', {}, ...lines(l.signature.map(t)))),
  ];
  const [address = ''] = REVEAL_ORDER[lang].match(/\S+@[\w-]+\.\w+/) ?? [];
  const [before = '', after = ''] = REVEAL_ORDER[lang].split(address);
  const order = h('p', { class: 'hidden-order' }, t(before), h('b', {}, address), t(after));
  const light = h('canvas', { class: 'light', 'aria-hidden': 'true' });
  const paper = h('article', { class: 'paper', lang }, light, ...blocks, order);
  const pane = h('div', { class: 'window', 'aria-hidden': 'true' });
  return { root: h('div', { class: 'letter' }, pane, paper), paper, light, pane, blocks: [...blocks, order], order };
}
