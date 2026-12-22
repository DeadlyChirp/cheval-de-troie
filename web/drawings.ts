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
