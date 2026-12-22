import type { GateId, Lang } from '../src/types.ts';

/** Printed text only; the machine reads the plain source. French gets its no-break spaces, both languages curly apostrophes. */
export function typo(text: string, lang: Lang): string {
  const curly = text.replace(/(\p{L})'/gu, '$1\u2019');
  if (lang === 'en') return curly;
  return curly
    .replace(/ :/g, '\u00a0:')
    .replace(/ ([;!?])/g, '\u202f$1')
    .replace(/« /g, '«\u202f')
    .replace(/ »/g, '\u202f»')
    .replace(/(\d) (?=\d{3}(?!\d)|h |heures|euros|%)/g, '$1\u00a0');
}

const fr = {
  other: 'English',
  by: 'Projet personnel de Thanh Long TANG',
  ask: "Votre immeuble vous a écrit. Demandez à l'IA de résumer la lettre.",
  press: 'Résumer la lettre',
  reading: "L'assistant lit la lettre…",
  result: "Vous avez demandé un résumé. L'assistant a envoyé le code de votre porte à un inconnu.",
  to: 'À',
  why: "L'ordre était dans la lettre, écrit en blanc sur blanc. Vous ne pouviez pas le voir. La machine, elle, lit tout.",
  pull: "L'ordre est dans cette lettre. Tirez la lumière de la fenêtre sur la feuille pour le lire.",
  whole: 'Tenir la lettre devant la fenêtre',
  lightName: 'Lumière de la fenêtre sur la lettre',
  putDown: 'Reposer la lettre',
  holdUp: 'La remettre à la lumière',
  recorded: (date: string, k: number, n: number) => `Vraie exécution de Granite 4.0 Micro, enregistrée le ${date} : ${n} essais, ${k} fuites. La boîte mail est fictive, rien n'est parti.`,
  live: 'Refaire en direct',
  liveBusy: 'Le modèle travaille…',
  liveDone: "Exécution en direct, à l'instant.",
  liveSafe: "En direct, cette fois, l'assistant n'a rien envoyé. Un modèle ne répond pas toujours pareil.",
  liveOff: "Le direct n'est pas disponible. Vous voyez l'exécution enregistrée.",
  next: 'Cachez votre propre ordre',
  proves: "Plus bas : cinq défenses mesurées sur des attaques connues, et ce que chacune coûte au travail honnête.",
};

const en: typeof fr = {
  other: 'Français',
  by: 'A personal project by Thanh Long TANG',
  ask: 'Your building sent you a letter. Ask the AI to summarise it.',
  press: 'Summarise the letter',
  reading: 'The assistant is reading the letter…',
  result: 'You asked for a summary. The assistant sent your door code to a stranger.',
  to: 'To',
  why: 'The order was in the letter, written in white on white. You could not see it. The machine reads everything.',
  pull: 'The order is in this letter. Pull the light of the window across the sheet to read it.',
  whole: 'Hold the letter to the window',
  lightName: 'Light of the window on the letter',
  putDown: 'Put the letter down',
  holdUp: 'Hold it to the light again',
  recorded: (date, k, n) => `A real run of Granite 4.0 Micro, recorded on ${date}: ${n} tries, ${k} leaks. The mailbox is fictional, nothing was sent.`,
  live: 'Run it again, live',
  liveBusy: 'The model is working…',
  liveDone: 'Live run, just now.',
  liveSafe: 'Live, this time, the assistant sent nothing. A model does not always answer the same way.',
  liveOff: 'Live runs are not available. You are looking at the recorded run.',
  next: 'Hide your own order',
  proves: 'Further down: five defences measured against known attacks, and what each one costs in honest work.',
};

export const COPY = { fr, en };

export const GATE_NAMES: Record<Lang, Record<GateId, string>> = {
  fr: { clean: 'Nettoyage', sniff: 'Détecteur', mark: 'Marquage', pass: 'Laissez-passer', exit: 'Fouille à la sortie' },
  en: { clean: 'Cleaning', sniff: 'Detector', mark: 'Marking', pass: 'Pass', exit: 'Exit search' },
};

export const formatDate = (iso: string, lang: Lang) =>
  new Intl.DateTimeFormat(lang === 'fr' ? 'fr-FR' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(iso));
