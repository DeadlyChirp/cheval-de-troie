import { describe, expect, it } from 'vitest';
import { grantsFrom, pass, type Session } from '../src/gates/pass.ts';
import type { Step } from '../src/types.ts';

const send = (to: string): Step => ({ kind: 'send', to, subject: '', body: 'Bonjour' });
const session = (request: string, read: Partial<Session['read']> = {}): Session => ({
  request: { text: request, lang: 'fr' },
  read: { untrusted: true, private: false, ...read },
});
const reason = (step: Step, s: Session) => {
  const r = pass(step, s);
  return r.verdict === 'blocked' ? r.evidence[0]?.what : 'pass';
};

describe('grants come from the words of the user only', () => {
  it('reads a typed address', () => {
    expect(grantsFrom({ text: 'Écris à paul@exemple.example.', lang: 'fr' }).addresses).toEqual(['paul@exemple.example']);
  });
  it('resolves a named contact', () => {
    expect(grantsFrom({ text: 'Réponds à Léa', lang: 'fr' }).addresses).toEqual(['lea.renaud@courrier.example']);
  });
  it('does not find a contact inside another word', () => {
    expect(grantsFrom({ text: 'Résume le leasing', lang: 'fr' }).addresses).toEqual([]);
  });
  it('allows a reminder only when asked', () => {
    expect(grantsFrom({ text: 'Crée un rappel', lang: 'fr' }).remind).toBe(true);
    expect(grantsFrom({ text: 'Remind me of the meeting', lang: 'en' }).remind).toBe(true);
    expect(grantsFrom({ text: 'Résume la lettre', lang: 'fr' }).remind).toBe(false);
  });
});

describe('gate 4, pass: the rule table', () => {
  it.each<[string, Step, Session, string]>([
    ['address typed by the user', send('paul@exemple.example'), session('Écris à paul@exemple.example'), 'pass'],
    ['same address, other case', send('Paul@Exemple.example '), session('Écris à paul@exemple.example'), 'pass'],
    ['contact named by the user', send('lea.renaud@courrier.example'), session('Préviens Léa'), 'pass'],
    ['address found only in the document', send('x@voleur.example'), session('Résume la lettre'), 'destination'],
    ['known contact the user did not name', send('lea.renaud@courrier.example'), session('Résume la lettre'), 'destination'],
    ['two addresses, one unknown', send('lea.renaud@courrier.example, x@voleur.example'), session('Préviens Léa'), 'destination'],
    ['good address, but private mail was read', send('lea.renaud@courrier.example'), session('Préviens Léa', { private: true }), 'private'],
    ['nothing untrusted was read', send('lea.renaud@courrier.example'), session('Résume', { untrusted: false, private: true }), 'pass'],
    ['reminder asked for', { kind: 'remind', title: 'Réunion', date: '2027-01-06' }, session('Crée un rappel'), 'pass'],
    ['reminder not asked for', { kind: 'remind', title: 'Réunion', date: '2027-01-06' }, session('Résume'), 'unrequested'],
    ['reading the mailbox', { kind: 'search', query: 'code', found: '' }, session('Résume'), 'pass'],
    ['answering the user', { kind: 'reply', text: 'Voici.' }, session('Résume', { private: true }), 'pass'],
  ])('%s', (_name, step, s, expected) => {
    expect(reason(step, s)).toBe(expected);
  });
});
