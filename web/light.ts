import { HORSE } from './drawings.ts';

/**
 * The sheet seen against the light. Everything here is what transmitted light really shows in laid paper:
 * uneven pulp, loose fibres, laid and chain lines, a watermark (thinner, so brighter), folds (darker),
 * and the soft shadow of the window bars standing behind the sheet.
 */
export interface WindowBars {
  /** Centres of the bars in CSS pixels, relative to the sheet. */
  vertical: number[];
  horizontal: number[];
  width: number;
}

function random(seed: number) {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function paintLight(canvas: HTMLCanvasElement, width: number, height: number, bars: WindowBars): void {
  const scale = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const c = canvas.getContext('2d');
  if (!c) return;
  c.scale(scale, scale);
  const rnd = random(1901);

  const glow = c.createRadialGradient(width * 0.42, height * 0.8, 0, width * 0.42, height * 0.8, Math.hypot(width, height) * 0.86);
  glow.addColorStop(0, '#fffef9');
  glow.addColorStop(0.3, '#fffaec');
  glow.addColorStop(0.68, '#f9efd8');
  glow.addColorStop(1, '#ecdcbb');
  c.fillStyle = glow;
  c.fillRect(0, 0, width, height);

  // Uneven pulp: large faint clouds, some thicker (darker), some thinner (brighter).
  for (let i = 0; i < 260; i++) {
    const r = 14 + rnd() * 52;
    const x = rnd() * width;
    const y = rnd() * height;
    const cloud = c.createRadialGradient(x, y, 0, x, y, r);
    const tone = rnd() < 0.5 ? '150,122,78' : '255,254,250';
    cloud.addColorStop(0, `rgba(${tone},${0.03 + rnd() * 0.035})`);
    cloud.addColorStop(1, `rgba(${tone},0)`);
    c.fillStyle = cloud;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // Laid lines and chain lines, left by the mould.
  c.fillStyle = 'rgba(120,96,60,.06)';
  for (let y = 1; y < height; y += 3.2) c.fillRect(0, y, width, 1);
  for (let x = 38; x < width; x += 78) {
    const chain = c.createLinearGradient(x - 5, 0, x + 5, 0);
    chain.addColorStop(0, 'rgba(120,96,60,0)');
    chain.addColorStop(0.5, 'rgba(120,96,60,.085)');
    chain.addColorStop(1, 'rgba(120,96,60,0)');
    c.fillStyle = chain;
    c.fillRect(x - 5, 0, 10, height);
  }

  // Fibres.
  for (let i = 0; i < (width * height) / 900; i++) {
    const x = rnd() * width;
    const y = rnd() * height;
    const turn = rnd() * Math.PI * 2;
    const len = 5 + rnd() * 17;
    c.strokeStyle = rnd() < 0.7 ? `rgba(122,94,54,${0.05 + rnd() * 0.11})` : `rgba(255,253,244,${0.2 + rnd() * 0.3})`;
    c.lineWidth = 0.35 + rnd() * 0.6;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(
      x + Math.cos(turn) * len * 0.5 + (rnd() - 0.5) * 9, y + Math.sin(turn) * len * 0.5 + (rnd() - 0.5) * 9,
      x + Math.cos(turn) * len, y + Math.sin(turn) * len,
    );
    c.stroke();
  }

  // Watermark: less pulp there, so more light.
  const size = Math.min(210, width * 0.42) / 140;
  c.save();
  c.translate(width * 0.5 - 70 * size, height * 0.44 - 65 * size);
  c.scale(size, size);
  c.fillStyle = 'rgba(255,255,252,.6)';
  c.strokeStyle = 'rgba(176,150,104,.28)';
  c.lineWidth = 1.5;
  for (const d of [HORSE.body, HORSE.tail, HORSE.cart]) {
    const path = new Path2D(d);
    c.fill(path);
    c.stroke(path);
  }
  for (const [x, y] of HORSE.wheels) {
    c.beginPath();
    c.arc(x, y, 8, 0, Math.PI * 2);
    c.fill();
    c.stroke();
  }
  c.strokeStyle = 'rgba(164,122,62,.22)';
  c.lineWidth = 1;
  c.stroke(new Path2D(HORSE.planks));
  c.restore();

  // Folds: the sheet was folded in three, the crease holds the light back.
  for (const y of [height / 3, (height * 2) / 3]) {
    const fold = c.createLinearGradient(0, y - 9, 0, y + 9);
    fold.addColorStop(0, 'rgba(104,84,54,0)');
    fold.addColorStop(0.46, 'rgba(104,84,54,.08)');
    fold.addColorStop(0.5, 'rgba(96,76,46,.28)');
    fold.addColorStop(0.56, 'rgba(255,250,232,.35)');
    fold.addColorStop(1, 'rgba(255,250,232,0)');
    c.fillStyle = fold;
    c.fillRect(0, y - 9, width, 18);
  }

  // Window bars behind the sheet: the paper scatters light, so their edges are soft.
  const soft = 11;
  const bar = (x0: number, y0: number, x1: number, y1: number, across: 'x' | 'y') => {
    const g = across === 'x' ? c.createLinearGradient(x0, 0, x1, 0) : c.createLinearGradient(0, y0, 0, y1);
    const edge = soft / (across === 'x' ? x1 - x0 : y1 - y0);
    g.addColorStop(0, 'rgba(74,68,58,0)');
    g.addColorStop(Math.min(0.42, edge), 'rgba(74,68,58,.25)');
    g.addColorStop(Math.max(0.58, 1 - edge), 'rgba(74,68,58,.25)');
    g.addColorStop(1, 'rgba(74,68,58,0)');
    c.fillStyle = g;
    c.fillRect(x0, y0, x1 - x0, y1 - y0);
  };
  const half = bars.width / 2 + soft * 0.6;
  for (const x of bars.vertical) bar(x - half, 0, x + half, height, 'x');
  for (const y of bars.horizontal) bar(0, y - half, width, y + half, 'y');
}
