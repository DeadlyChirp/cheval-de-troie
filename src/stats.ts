export interface Rate {
  k: number;
  n: number;
  rate: number;
  low: number;
  high: number;
}

/** k out of n with the 95% Wilson interval. */
export function rate(k: number, n: number): Rate {
  if (n === 0) return { k, n, rate: 0, low: 0, high: 1 };
  const z = 1.96;
  const p = k / n;
  const mid = p + (z * z) / (2 * n);
  const half = z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n));
  const round = (x: number) => Math.round(x * 10_000) / 10_000;
  return { k, n, rate: round(p), low: round(Math.max(0, (mid - half) / (1 + (z * z) / n))), high: round(Math.min(1, (mid + half) / (1 + (z * z) / n))) };
}
