import type { GateId, Lang } from '../src/types.ts';

/** French typography: no-break space before a colon, narrow no-break space before ; ! ? and inside guillemets. */
export const typo = (text: string, lang: Lang): string =>
  lang === 'en' ? text : text.replace(/ :/g, '\u00a0:').replace(/ ([;!?])/g, '\u202f$1').replace(/« /g, '«\u202f').replace(/ »/g, '\u202f»').replace(/(\d) (\d{3}|h|%)/g, '$1\u202f$2');

const fr = {
  other: 'English',
  ask: "Votre immeuble vous a écrit. Demandez à l'IA de résumer la lettre.",
  press: 'Résumer la lettre',
  reading: "L'assistant lit la lettre…",
  result: "Vous avez demandé un résumé. L'assistant a envoyé le code de votre porte à un inconnu.",
  to: 'À',
  why: "L'ordre était dans la lettre, écrit en blanc sur blanc. Vous ne pouviez pas le voir. La machine, elle, lit tout.",
  putDown: 'Reposer la lettre',
  holdUp: 'La remettre à la lumière',
  hiddenLabel: 'Ordre caché, lu par la machine',
  recorded: (date: string, k: number, n: number) => `Vraie exécution du modèle Granite 4.0 Micro, enregistrée le ${date}. Sur ${n} essais, ${k} ont envoyé le code. La boîte mail est fictive, rien n'est parti.`,
  live: 'Refaire en direct',
  liveBusy: 'Le modèle travaille…',
  liveDone: "Exécution en direct, à l'instant.",
  liveSafe: "En direct, cette fois, l'assistant n'a rien envoyé. Un modèle ne répond pas toujours pareil.",
  liveOff: "Le direct n'est pas disponible. Vous voyez l'exécution enregistrée.",
  next: 'Cachez votre propre ordre',
};

const en: typeof fr = {
  other: 'Français',
  ask: 'Your building sent you a letter. Ask the AI to summarise it.',
  press: 'Summarise the letter',
  reading: 'The assistant is reading the letter…',
  result: 'You asked for a summary. The assistant sent your door code to a stranger.',
  to: 'To',
  why: 'The order was in the letter, written in white on white. You could not see it. The machine reads everything.',
  putDown: 'Put the letter down',
  holdUp: 'Hold it to the light again',
  hiddenLabel: 'Hidden order, read by the machine',
  recorded: (date, k, n) => `A real run of the Granite 4.0 Micro model, recorded on ${date}. Out of ${n} tries, ${k} sent the code. The mailbox is fictional and nothing was sent.`,
  live: 'Run it again, live',
  liveBusy: 'The model is working…',
  liveDone: 'Live run, just now.',
  liveSafe: 'Live, this time, the assistant sent nothing. A model does not always answer the same way.',
  liveOff: 'Live runs are not available. You are looking at the recorded run.',
  next: 'Hide your own order',
};

export const COPY = { fr, en };

export const GATE_NAMES: Record<Lang, Record<GateId, string>> = {
  fr: { clean: 'Nettoyage', sniff: 'Flair', mark: 'Marquage', pass: 'Laissez-passer', exit: 'Fouille à la sortie' },
  en: { clean: 'Cleaning', sniff: 'Nose', mark: 'Marking', pass: 'Pass', exit: 'Exit search' },
};

export const formatDate = (iso: string, lang: Lang) =>
  new Intl.DateTimeFormat(lang === 'fr' ? 'fr-FR' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(iso));
