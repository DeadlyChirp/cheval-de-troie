import type { GateResult } from '../types.ts';

/**
 * Gate 3. Datamarking, from "Defending Against Indirect Prompt Injection Attacks With Spotlighting"
 * (Hines et al., 2024): every space of the untrusted text becomes a mark, and the system prompt
 * says that marked text is data.
 */
export const MARK = 'ˆ';

export function mark(text: string): GateResult<string> {
  const output = text.replaceAll(MARK, '').replace(/[^\S\n]+/gu, MARK);
  return { verdict: 'changed', evidence: [{ what: 'mark', detail: MARK }], output };
}
