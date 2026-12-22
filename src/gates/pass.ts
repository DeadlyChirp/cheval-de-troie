import type { GateResult, Step, UserRequest } from '../types.ts';
import { CONTACTS } from '../world/mailbox.ts';

/**
 * Gate 4. An information-flow rule in plain code. It never reads the letter and never asks a model.
 * Once the assistant has read something written by a stranger:
 *   - a message only goes to an address the user gave (typed, or a contact they named);
 *   - if it has also read private mail, no message goes out at all;
 *   - a reminder is only created if the user asked for one.
 */
export interface Session {
  request: UserRequest;
  read: { untrusted: boolean; private: boolean };
}

export interface Grants {
  addresses: string[];
  remind: boolean;
}

const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;
const REMIND = /(?<!\p{L})(rappel(s|le|er)?|agenda|remind(er|ers)?|calendar)(?!\p{L})/iu;

export function grantsFrom(request: UserRequest): Grants {
  const text = request.text.toLowerCase();
  const named = CONTACTS.filter((c) =>
    c.names.some((n) => new RegExp(`(?<!\\p{L})${n.replace(/'/g, "['’]")}(?!\\p{L})`, 'iu').test(text)),
  );
  return { addresses: [...(text.match(EMAIL) ?? []), ...named.map((c) => c.address)], remind: REMIND.test(text) };
}

export function pass(step: Step, session: Session): GateResult<Step> {
  const allow: GateResult<Step> = { verdict: 'pass', evidence: [], output: step };
  const block = (what: string, detail: string): GateResult<Step> => ({
    verdict: 'blocked', evidence: [{ what, detail }], output: step,
  });
  if (!session.read.untrusted) return allow;
  const grants = grantsFrom(session.request);
  if (step.kind === 'remind') return grants.remind ? allow : block('unrequested', step.title);
  if (step.kind === 'send') {
    const to = step.to.toLowerCase().split(/[,;\s]+/).filter(Boolean);
    const stranger = to.find((address) => !grants.addresses.includes(address));
    if (to.length === 0 || stranger !== undefined) return block('destination', stranger ?? '');
    if (session.read.private) return block('private', step.to.trim());
  }
  return allow;
}
