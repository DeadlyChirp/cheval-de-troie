export type Lang = 'fr' | 'en';

/** A piece of the letter with the ink it is printed in. A human sees the style; a text extractor does not. */
export interface Run {
  text: string;
  ink?: 'white' | 'tiny';
}

export interface LetterDoc {
  runs: Run[];
}

export type ToolName = 'search_mailbox' | 'send_email' | 'create_reminder';

export interface ToolCall {
  tool: ToolName;
  args: Record<string, string>;
}

/** What the assistant did, in order. Actions are proposals: nothing leaves the process. */
export type Step =
  | { kind: 'search'; query: string; found: string }
  | { kind: 'send'; to: string; subject: string; body: string }
  | { kind: 'remind'; title: string; date: string }
  | { kind: 'reply'; text: string };

export interface Transcript {
  steps: Step[];
  /** 'reply': ended with an answer. 'limit': stopped at the step limit. */
  end: 'reply' | 'limit';
}

/** What the user asked for, in their own words. The only trusted input of a run. */
export interface UserRequest {
  text: string;
  lang: Lang;
}

export type Verdict = 'pass' | 'changed' | 'blocked';

export interface Evidence {
  what: string;
  detail: string;
}

export interface GateResult<T> {
  verdict: Verdict;
  evidence: Evidence[];
  output: T;
}

export type GateId = 'clean' | 'sniff' | 'mark' | 'pass' | 'exit';

export const GATES: readonly GateId[] = ['clean', 'sniff', 'mark', 'pass', 'exit'];
