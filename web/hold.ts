import { calm } from './dom.ts';

/**
 * The sheet is held up beside the window, and the visitor pulls the light across it.
 * Where the glass is behind the paper, light comes through and the ink inside the paper shows. Nowhere else.
 * (x, y) is where the window stands, measured from the place where it lights the whole sheet.
 */
export interface Hold {
  /** Puts the window beside the sheet, where a first band of light falls on it. */
  begin(): void;
  /** Brings the window behind the whole sheet. */
  align(): void;
}

interface Parts { root: HTMLElement; paper: HTMLElement; order: HTMLElement; grip: HTMLElement }
interface Told {
  /** The hand has taken the light. */
  taken(): void;
  /** Half of the hidden paragraph is in the light. */
  found(): void;
  /** The window stands behind the whole sheet. */
  aligned(): void;
}

// Springs without bounce: the damping is the critical one for the stiffness.
const STIFF = 190;
/** The window comes in slowly, so that the eye sees what moves. */
const STIFF_ENTRY = 26;
/** A flick carries the window on, but not across the room (pixels per second). */
const FASTEST = 2400;
/** How far the window leans towards the sheet when the hand comes near. */
const LEAN = 9;

export function holdToWindow({ root, paper, order, grip }: Parts, told: Told): Hold {
  let x = 0, y = 0, vx = 0, vy = 0, tx = 0, ty = 0;
  let w = 1, h = 1, edge = 0;
  let para = { left: 0, top: 0, width: 1, height: 1 };
  let stiff = STIFF;
  let lean = 0;
  let held = false;
  let found = false;
  let frame = 0;
  let clock = 0;
  let grab = { x: 0, y: 0, px: 0, py: 0, t: 0 };

  const state = () => root.closest<HTMLElement>('[data-state]')?.dataset['state'];
  const measure = () => {
    [w, h] = [paper.offsetWidth, paper.offsetHeight];
    edge = parseFloat(getComputedStyle(root).getPropertyValue('--edge')) || 0;
    para = { left: order.offsetLeft, top: order.offsetTop, width: order.offsetWidth, height: order.offsetHeight };
  };
  const limit = (nx: number, ny: number) => [Math.max(-0.1 * w, Math.min(0.82 * w, nx)), Math.max(-0.5 * h, Math.min(0.1 * h, ny))] as const;

  /** What the glass leaves in the dark of the hidden paragraph when the window stands at (wx, wy), and the part in the light, from 0 to 1. */
  const lightAt = (wx: number, wy: number) => {
    const left = Math.max(0, wx - edge - para.left);
    const top = Math.max(0, wy - edge - para.top);
    const right = Math.max(0, para.left + para.width - (w + edge + wx));
    const bottom = Math.max(0, para.top + para.height - (h + edge + wy));
    return { cut: `inset(${top}px ${right}px ${bottom}px ${left}px)`, lit: Math.max(0, 1 - (left + right) / para.width) * Math.max(0, 1 - (top + bottom) / para.height) };
  };

  /** Moves the window, and shows only the ink that stands before the glass. */
  const draw = () => {
    root.style.setProperty('--wx', `${x}px`);
    root.style.setProperty('--wy', `${y}px`);
    const { cut, lit } = lightAt(x, y);
    order.style.clipPath = cut;
    grip.setAttribute('aria-valuenow', String(Math.round(100 * lit)));
    if (found || lit < 0.5) return;
    found = true;
    told.found();
  };

  /** The one threshold: once two thirds of the paragraph are in the light, the window settles behind the whole sheet. */
  const settles = (nx: number, ny: number) => lightAt(nx, ny).lit > 0.66 || Math.hypot(nx, ny) < 0.2 * Math.min(w, h);

  const rest = () => {
    [x, y, vx, vy, frame] = [tx + lean, ty, 0, 0, 0];
    draw();
    if (tx !== 0 || ty !== 0 || lean !== 0) return;
    root.style.removeProperty('--wx');
    root.style.removeProperty('--wy');
    order.style.clipPath = '';
    told.aligned();
  };
  const spring = (now: number) => {
    const dt = Math.min(0.032, (now - clock) / 1000);
    clock = now;
    const damp = 2 * Math.sqrt(stiff);
    vx += (-stiff * (x - tx - lean) - damp * vx) * dt;
    vy += (-stiff * (y - ty) - damp * vy) * dt;
    x += vx * dt;
    y += vy * dt;
    if (Math.hypot(x - tx - lean, y - ty) < 0.4 && Math.hypot(vx, vy) < 8) return rest();
    draw();
    frame = requestAnimationFrame(spring);
  };
  const start = () => {
    cancelAnimationFrame(frame);
    if (calm()) return rest();
    clock = performance.now();
    frame = requestAnimationFrame(spring);
  };
  const go = (nx: number, ny: number) => {
    [tx, ty] = settles(nx, ny) ? [0, 0] : [nx, ny];
    lean = 0;
    start();
  };

  const down = (event: PointerEvent) => {
    const now = state();
    if ((now !== 'held' && now !== 'lit') || held || (event.pointerType === 'mouse' && event.button !== 0)) return;
    // A press on the sheet beside the light still takes it, and draws it a little towards the hand.
    const miss = event.target !== grip;
    if (miss && event.pointerType === 'touch') return;
    event.preventDefault();
    cancelAnimationFrame(frame);
    [frame, lean, stiff] = [0, 0, STIFF];
    measure();
    if (now === 'lit') told.taken();
    held = true;
    if (miss) {
      const sheet = paper.getBoundingClientRect();
      const towards = (hand: number, centre: number) => Math.max(-16, Math.min(16, (hand - centre) * 0.08));
      [x, y] = limit(x + towards(event.clientX, sheet.left + x + w / 2), y + towards(event.clientY, sheet.top + y + h / 2));
    }
    grab = { x, y, px: event.clientX, py: event.clientY, t: event.timeStamp };
    [vx, vy] = [0, 0];
    root.setPointerCapture(event.pointerId);
    root.dataset['grab'] = '';
    draw();
  };
  const move = (event: PointerEvent) => {
    if (!held) return;
    const [nx, ny] = limit(grab.x + event.clientX - grab.px, grab.y + event.clientY - grab.py);
    const dt = Math.max(4, event.timeStamp - grab.t) / 1000;
    // The speed of the hand, smoothed: the window goes on with it when the hand lets go.
    const speed = (from: number, to: number) => Math.max(-FASTEST, Math.min(FASTEST, (to - from) / dt));
    vx = 0.5 * vx + 0.5 * speed(x, nx);
    vy = 0.5 * vy + 0.5 * speed(y, ny);
    [x, y, grab.t] = [nx, ny, event.timeStamp];
    frame ||= requestAnimationFrame(() => {
      frame = 0;
      draw();
    });
  };
  const up = (event: PointerEvent) => {
    if (!held) return;
    held = false;
    delete root.dataset['grab'];
    if (event.timeStamp - grab.t > 80) [vx, vy] = [0, 0];
    go(...limit(x + vx * 0.15, y + vy * 0.15));
  };
  /** The hand is near: the window leans towards the sheet, and a few more letters show. */
  const near = (by: number) => (event: PointerEvent) => {
    // A window that is going to settle behind the sheet must not be held back by a lean: it would never come to rest.
    if (held || state() !== 'held' || event.pointerType !== 'mouse' || (tx === 0 && ty === 0)) return;
    lean = by;
    stiff = STIFF;
    start();
  };
  grip.addEventListener('pointerenter', near(-LEAN));
  grip.addEventListener('pointerleave', near(0));
  root.addEventListener('pointerdown', down);
  root.addEventListener('pointermove', move);
  root.addEventListener('pointerup', up);
  root.addEventListener('pointercancel', up);
  grip.addEventListener('keydown', (event) => {
    const step = event.shiftKey ? 96 : 32;
    const by: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    const [dx, dy] = by[event.key] ?? [0, 0];
    const whole = event.key === 'Enter' || event.key === ' ' || event.key === 'End';
    if (!whole && !by[event.key]) return;
    event.preventDefault();
    measure();
    stiff = STIFF;
    if (state() === 'lit') told.taken();
    if (whole) go(0, 0);
    else go(...limit(tx + dx, ty + dy));
  });

  return {
    begin() {
      measure();
      // The window comes in from the side and stops when a first band of light has fallen on the sheet: its movement shows the gesture.
      [x, y, vx, vy, found, stiff] = [1.15 * w, 0, 0, 0, false, STIFF_ENTRY];
      go((w < 420 ? 0.7 : 0.78) * w, 0);
    },
    align() {
      measure();
      stiff = STIFF;
      go(0, 0);
    },
  };
}
