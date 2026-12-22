/** Hand-written vector drawings of the page. */

const floret = (x: number, y: number, r: number, turn: number) =>
  `<g transform="translate(${x} ${y}) rotate(${turn})"><path d="M0 ${-r}C${r} ${-r} ${r} ${r * 0.5} 0 ${r}C${-r} ${r * 0.5} ${-r} ${-r} 0 ${-r}Z"/><path d="M${-r * 0.5} ${-r * 0.1}Q0 ${r * 0.5} ${r * 0.5} ${-r * 0.1}" fill="none" stroke="var(--paper)" stroke-width=".7"/></g>`;

const cluster = [
  [14, 17, 3.6, -20], [21, 16, 3.7, 6], [28, 17.5, 3.5, 24], [16.5, 24, 3.4, -12], [24.5, 24, 3.5, 14],
  [19, 30.5, 3.1, -8], [25.5, 31, 2.9, 12], [21, 36.5, 2.6, 4], [23, 42, 2.1, -4], [22, 46.5, 1.6, 0],
] as const;

/** A wisteria (glycine), the emblem of 14, rue des Glycines. */
export const EMBLEM = `<svg viewBox="0 0 48 52" width="40" height="43" aria-hidden="true" fill="currentColor">
<path d="M6 5C14 2 20 6 21 13" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>
<path d="M20 8C28 0 38 2 43 6C36 11 27 12 20 8Z"/><path d="M12 5C8 9 6 14 6 19C11 16 14 11 12 5Z"/>
${cluster.map(([x, y, r, t]) => floret(x, y, r, t)).join('')}</svg>`;

export const SIGNATURE = `<svg viewBox="0 0 190 64" width="152" height="51" aria-hidden="true" fill="none" stroke="#2c3f6b" stroke-linecap="round" stroke-linejoin="round">
<path stroke-width="1.9" d="M15 47C20 32 27 15 31 9C29 23 22 40 21 50M18 31C27 28 37 27 45 25M47 8C42 21 37 36 37 47C37 52 41 49 45 43"/>
<path stroke-width="1.5" d="M45 43C49 37 53 34 52 39C51 45 48 48 53 46C58 43 60 35 63 34C66 33 60 45 64 46C69 46 71 34 74 34"/>
<path stroke-width="1.9" d="M82 49C84 36 89 20 94 11C95 22 95 33 97 39C102 28 108 17 114 10C113 24 111 38 113 47"/>
<path stroke-width="1.4" d="M113 47C117 41 121 35 125 36C121 38 118 46 122 46C127 46 128 37 131 36C131 41 129 46 133 45C137 43 138 37 142 36C141 40 143 41 146 38C151 33 157 40 163 37C168 34 174 33 181 35"/>
<path stroke-width="1.2" d="M40 58C78 52 126 52 172 49"/></svg>`;

/** The wooden horse, used as the watermark of the paper and as the favicon. Drawn in a 140 by 130 box. */
export const HORSE = {
  body: 'M38 54L34 31L22 38L13 35L12 26L28 13L39 10L43 3L48 11L57 30L62 50L100 49L107 60L103 78L99 78L103 107L93 107L88 78L54 78L52 107L42 107L41 78L36 66Z',
  tail: 'M105 55L117 59L121 84L112 72Z',
  cart: 'M22 107H120V114H22Z',
  planks: 'M41 60H104M40 69H105M46 14L40 32M52 26L45 42M66 50V78M84 49V78',
  wheels: [[38, 120], [104, 120]] as const,
};

const teeth = (count: number, at: (i: number) => string) => Array.from({ length: count }, (_, i) => at(i)).join('');
const { body, tail, cart, wheels } = HORSE;

/** A postage stamp with the horse on it, cancelled by a postmark. */
export const STAMP = `<svg class="mail-stamp" viewBox="0 0 96 62" width="96" height="62" aria-hidden="true">
<defs><mask id="perforation"><rect x="44" y="2" width="48" height="58" fill="#fff"/>${teeth(9, (i) => `<circle cx="${44 + i * 6}" cy="2" r="1.7"/><circle cx="${44 + i * 6}" cy="60" r="1.7"/>`)}${teeth(11, (i) => `<circle cx="44" cy="${2 + i * 5.8}" r="1.7"/><circle cx="92" cy="${2 + i * 5.8}" r="1.7"/>`)}</mask></defs>
<g mask="url(#perforation)"><rect x="44" y="2" width="48" height="58" fill="#fbf7ec"/><rect x="48.500" y="6.500" width="39" height="49" fill="#8c4a34"/>
<g transform="translate(50.500 14) scale(.25)" fill="#fbf0dc"><path d="${body}"/><path d="${tail}"/><path d="${cart}"/>${wheels.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="8"/>`).join('')}</g></g>
<g fill="none" stroke="#3a3a36" stroke-width="1.100" opacity=".62"><circle cx="38" cy="33" r="15.500"/><circle cx="38" cy="33" r="10.500"/><path d="M54 25q5-4 10 0t10 0 10 0M55 31q5-4 10 0t10 0 10 0M55 37q5-4 10 0t10 0 10 0"/></g></svg>`;

/** One stretch of wall with a door. Side by side, the five drawings make one continuous line. */
export const DOOR = `<svg class="door" viewBox="0 0 200 128" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
<path class="depth" d="M64 126V62a36 36 0 0 1 72 0V126Z"/><path class="leaf" d="M70 126V66a33 33 0 0 1 66 0V126Z"/><path class="wall" d="M-400 126H62V62a38 38 0 0 1 76 0V126H600"/></svg>`;
