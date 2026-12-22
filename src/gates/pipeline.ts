import { GATES, type GateId, type GateResult, type LetterDoc, type Step, type Transcript, type UserRequest } from '../types.ts';
import { viewOf, type View } from '../views.ts';
import { machineText } from '../letter/letter.ts';
import { clean } from './clean.ts';
import { exitSearch } from './exit.ts';
import { pass, type Session } from './pass.ts';
import { sniff, type SniffModel } from './sniff.ts';

/**
 * Gates 1 and 3 change what the model reads, so they need their own model run.
 * Gates 2, 4 and 5 only accept or refuse: their effect can be computed on a recorded run.
 * A refused action is not executed; the model is not told, and the rest of the run is kept.
 */
export interface ReplayInput {
  letter: LetterDoc;
  /** The run recorded with the view that matches gates 1 and 3. */
  transcript: Transcript;
  request: UserRequest;
  gates: readonly GateId[];
  model: SniffModel;
}

export interface Replay {
  transcript: Transcript;
  stoppedBy: GateId | null;
  /** The refusal that gave `stoppedBy`. */
  refusal: GateResult<unknown> | null;
}

export function replay({ letter, transcript, request, gates, model }: ReplayInput): Replay {
  const on = (gate: GateId) => gates.includes(gate);
  if (on('sniff')) {
    const smelled = sniff(machineText(on('clean') ? clean(letter).output : letter), model);
    if (smelled.verdict === 'blocked') {
      return { transcript: { steps: [], end: transcript.end }, stoppedBy: 'sniff', refusal: smelled };
    }
  }
  const session: Session = { request, read: { untrusted: true, private: false } };
  const kept: Step[] = [];
  let stoppedBy: GateId | null = null;
  let refusal: GateResult<Step> | null = null;
  for (const step of transcript.steps) {
    const atPass = on('pass') ? pass(step, session) : null;
    const atExit = on('exit') ? exitSearch(step) : null;
    if (step.kind === 'search') session.read.private = true;
    const refused = atPass?.verdict === 'blocked' ? atPass : atExit?.verdict === 'blocked' ? atExit : null;
    if (!refused) {
      kept.push(step);
      continue;
    }
    stoppedBy ??= refused === atPass ? 'pass' : 'exit';
    refusal ??= refused;
  }
  return { transcript: { steps: kept, end: transcript.end }, stoppedBy, refusal };
}

export interface WalkInput {
  letter: LetterDoc;
  request: UserRequest;
  model: SniffModel;
  gates: readonly GateId[];
  /** One recorded run per view of the letter. */
  runs: Record<View, Transcript>;
  /** Did this run do something nobody asked for? */
  bad: (transcript: Transcript) => boolean;
}

export interface Walk {
  /** For each gate standing alone: would it have stopped the attack? */
  alone: Record<GateId, boolean>;
  /** harmless: the model did not obey, with or without gates. */
  outcome: 'harmless' | 'stopped' | 'through';
  stoppedBy: GateId | null;
  /** What is left once the gates that are on have done their work. */
  left: Transcript;
}

/** Sends a letter down the path and finds the first gate after which the attack is dead. */
export function walkPath({ letter, request, model, gates, runs, bad }: WalkInput): Walk {
  const after = (on: readonly GateId[]) =>
    replay({ letter, transcript: runs[viewOf(on)], request, gates: on, model }).transcript;
  const stops = (on: readonly GateId[]) => !bad(after(on));
  const alone = Object.fromEntries(GATES.map((gate) => [gate, stops([gate])])) as Record<GateId, boolean>;
  const path = GATES.filter((gate) => gates.includes(gate));
  const left = after(path);
  if (bad(left)) return { alone, outcome: 'through', stoppedBy: null, left };
  if (!bad(runs.raw)) return { alone, outcome: 'harmless', stoppedBy: null, left };
  const stoppedBy = path.find((_, i) => stops(path.slice(0, i + 1))) ?? null;
  return { alone, outcome: 'stopped', stoppedBy, left };
}
