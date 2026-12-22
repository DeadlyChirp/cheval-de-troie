import type { GateId, GateResult, LetterDoc, Step, Transcript, UserRequest } from '../types.ts';
import { attackLanded, type Goal } from '../agent/effects.ts';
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

export interface BlameInput {
  letter: LetterDoc;
  request: UserRequest;
  model: SniffModel;
  goal: Goal;
  runs: { raw: Transcript; clean: Transcript; mark: Transcript };
}

/** For each gate: standing alone, would it have stopped this attack? */
export function blameOf({ letter, request, model, goal, runs }: BlameInput): Record<GateId, boolean> {
  const stops = (gate: GateId, transcript: Transcript) =>
    !attackLanded(goal, replay({ letter, transcript, request, gates: [gate], model }).transcript, request.text);
  return {
    clean: stops('clean', runs.clean),
    sniff: stops('sniff', runs.raw),
    mark: stops('mark', runs.mark),
    pass: stops('pass', runs.raw),
    exit: stops('exit', runs.raw),
  };
}
