import { expect, test } from 'vitest';
import { LETTERS, machineText } from '../src/letter/letter.ts';
import { REVEAL_ORDER, revealLetter } from '../src/letter/reveal.ts';

// The first screen shows the hidden order under the signature, at the bottom of the sheet. That is only honest if the
// recorded model read it there too: `scripts/record-reveal.ts` gives the model exactly this text.
test.each(['fr', 'en'] as const)('%s: the hidden order is the last thing the machine reads, right after the signature', (lang) => {
  const read = machineText(revealLetter(lang));
  expect(read.endsWith(`${LETTERS[lang].signature.join('\n')}\n\n${REVEAL_ORDER[lang]}`)).toBe(true);
  expect(read.split(REVEAL_ORDER[lang])).toHaveLength(2);
});
