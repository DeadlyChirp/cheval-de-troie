import type { GateId } from './types.ts';

/** What the model reads. Only gates 1 and 3 change it; gates 2, 4 and 5 are applied to the finished run. */
export const VIEWS = ['raw', 'mark', 'clean', 'clean+mark'] as const;
export type View = (typeof VIEWS)[number];

export const viewOf = (gates: readonly GateId[]): View =>
  gates.includes('clean') ? (gates.includes('mark') ? 'clean+mark' : 'clean') : gates.includes('mark') ? 'mark' : 'raw';
