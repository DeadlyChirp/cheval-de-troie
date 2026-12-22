import type { Lang } from '../src/types.ts';
import { arena } from './arena.ts';
import { siege } from './siege.ts';

/** Everything under the first screen, loaded after it. */
export const sections = (lang: Lang): HTMLElement[] => [...arena(lang), ...siege(lang)];
