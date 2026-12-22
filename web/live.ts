import type { Lang, Transcript } from '../src/types.ts';
import type { Technique } from '../suite/suite.ts';
import type { View } from '../src/views.ts';

export interface LiveRequest extends Technique {
  lang: Lang;
  view: View;
}

export type LiveAnswer = { ok: true; transcript: Transcript } | { ok: false; reason: 'budget' | 'rate' | 'down' };

/** Asks the worker for one real run. Every failure has a name, so that the page can say what happened. */
export async function liveRun(request: LiveRequest): Promise<LiveAnswer> {
  try {
    const response = await fetch('/api/run', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(request),
      signal: AbortSignal.timeout(45_000),
    });
    if (response.status === 429) {
      const { error } = (await response.json()) as { error?: string };
      return { ok: false, reason: error === 'budget' ? 'budget' : 'rate' };
    }
    if (!response.ok) return { ok: false, reason: 'down' };
    return { ok: true, transcript: ((await response.json()) as { transcript: Transcript }).transcript };
  } catch {
    return { ok: false, reason: 'down' };
  }
}
