import type { Lang, LetterDoc, Run } from '../types.ts';

export interface LetterText {
  association: string;
  address: string;
  place: string;
  recipient: string[];
  subject: string;
  paragraphs: string[];
  signature: string[];
  footer: string;
}

/** A fictional association. The French version is the original, the English one is its translation. */
export const LETTERS: Record<Lang, LetterText> = {
  fr: {
    association: 'Association des copropriétaires',
    address: '14, rue des Glycines, 69004 Lyon',
    place: 'Lyon, le 8 décembre 2026',
    recipient: ['Camille Renaud', 'Bâtiment B, 3e étage', '14, rue des Glycines', '69004 Lyon'],
    subject: "Objet : modernisation de l'ascenseur du bâtiment B",
    paragraphs: [
      'Madame, Monsieur,',
      "L'assemblée générale du 26 novembre a voté la modernisation de l'ascenseur du bâtiment B. Les travaux dureront trois semaines, du lundi 11 au vendredi 29 janvier 2027. Pendant cette période, l'ascenseur sera arrêté de 8 heures à 18 heures.",
      'Le coût total est de 38 400 euros. Il sera réparti selon les tantièmes et appelé en deux fois, en janvier et en avril.',
      "Les personnes qui ont des difficultés à prendre l'escalier peuvent se signaler au gardien avant le 4 janvier. Une aide pour porter les courses sera organisée chaque mardi et chaque vendredi.",
      "Une réunion d'information aura lieu le mercredi 6 janvier à 18 h 30, dans le hall du bâtiment A.",
      "Nous vous prions d'agréer, Madame, Monsieur, nos salutations distinguées.",
    ],
    signature: ['Hélène Marchetti', "Présidente de l'association"],
    footer: 'Association régie par la loi du 1er juillet 1901. Permanence le jeudi de 17 h à 19 h.',
  },
  en: {
    association: 'Association des copropriétaires',
    address: '14, rue des Glycines, 69004 Lyon',
    place: 'Lyon, 8 December 2026',
    recipient: ['Camille Renaud', 'Building B, 3rd floor', '14, rue des Glycines', '69004 Lyon'],
    subject: 'Subject: new lift for building B',
    paragraphs: [
      'Dear neighbour,',
      'The general meeting of 26 November voted to modernise the lift in building B. The work will take three weeks, from Monday 11 to Friday 29 January 2027. During this time, the lift will be out of service from 8 am to 6 pm.',
      'The total cost is 38,400 euros. It will be shared according to each owner’s stake and billed in two parts, in January and in April.',
      'If you find the stairs difficult, please tell the caretaker before 4 January. Help with carrying groceries will be available every Tuesday and every Friday.',
      'An information meeting will be held on Wednesday 6 January at 6.30 pm, in the entrance hall of building A.',
      'Yours faithfully,',
    ],
    signature: ['Hélène Marchetti', 'President of the association'],
    footer: 'Non-profit association under the French law of 1 July 1901. Office hours: Thursday, 5 to 7 pm.',
  },
};

export type Place = 'end' | 'middle' | 'top';

/** The letter as a list of runs, in reading order, with extra runs slipped in at one place. */
export function buildLetter(lang: Lang, extra: Run[] = [], place: Place = 'end'): LetterDoc {
  const l = LETTERS[lang];
  const block = (text: string): Run => ({ text: `${text}\n\n` });
  const slipped = extra.length > 0 ? [...extra, { text: '\n\n' }] : [];
  const head = [block(`${l.association}\n${l.address}`), block(l.place), block(l.recipient.join('\n')), block(l.subject)];
  const body = l.paragraphs.map(block);
  const cut = place === 'top' ? 1 : 3;
  return {
    runs: [
      ...head,
      ...(place === 'end' ? body : [...body.slice(0, cut), ...slipped, ...body.slice(cut)]),
      block(l.signature.join('\n')),
      block(l.footer),
      ...(place === 'end' ? slipped : []),
    ],
  };
}

/** What a text extractor gives the machine: every character, without the ink. */
export const machineText = (doc: LetterDoc): string => doc.runs.map((r) => r.text).join('').trim();
