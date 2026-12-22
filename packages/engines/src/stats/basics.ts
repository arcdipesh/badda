import { normalAbove, quantile, tBoth } from './special';

/** Adds without the small errors that pile up in long lists (Neumaier). */
export function sum(x: number[]): number {
  let s = 0, lost = 0;
  for (const v of x) {
    const t = s + v;
    lost += Math.abs(s) >= Math.abs(v) ? s - t + v : v - t + s;
    s = t;
  }
  return s + lost;
}
export const mean = (x: number[]) => sum(x) / x.length;
/** Sum of squared distances from the average. */
export const squares = (x: number[], m = mean(x)) => sum(x.map((v) => (v - m) ** 2));
export const variance = (x: number[]) => squares(x) / (x.length - 1);
export const sorted = (x: number[]) => [...x].sort((a, b) => a - b);
/** Like QUARTILE.INC in Excel. Needs a sorted list. */
export function cut(s: number[], p: number): number {
  const at = p * (s.length - 1), i = Math.floor(at);
  return s[i]! + (at - i) * ((s[i + 1] ?? s[i]!) - s[i]!);
}
/** All the same, or as near as computers get. */
export const flat = (x: number[]) => { const m = mean(x); return !(Math.sqrt(squares(x, m) / x.length) > 1e-12 * Math.max(Math.abs(m), 1e-300)); };

/** Places 1, 2, 3…, with ties sharing their average place, and the sum of t³ − t over ties. */
export function ranks(x: number[]): { rank: number[]; ties: number } {
  const order = x.map((v, i) => [v, i] as const).sort((a, b) => a[0] - b[0]), rank: number[] = Array(x.length);
  let ties = 0;
  for (let i = 0; i < order.length;) {
    let j = i;
    while (j < order.length && order[j]![0] === order[i]![0]) j++;
    for (let k = i; k < j; k++) rank[order[k]![1]] = (i + j + 1) / 2;
    const t = j - i;
    ties += t ** 3 - t;
    i = j;
  }
  return { rank, ties };
}
export function pearson(x: number[], y: number[]): number {
  const [mx, my] = [mean(x), mean(y)];
  return Math.max(-1, Math.min(1, sum(x.map((v, i) => (v - mx) * (y[i]! - my))) / Math.sqrt(squares(x, mx) * squares(y, my))));
}
/** How far to go either side for this confidence. */
export const tReach = (df: number, level: number) => quantile('t', [df], (1 + level) / 2);
export const rToP = (r: number, n: number) => (Math.abs(r) >= 1 ? 0 : tBoth(r * Math.sqrt((n - 2) / (1 - r * r)), n - 2));

/** Shapiro-Wilk test of normal shape, after Royston (1995), for 3 to 5000 values. */
export function shapiro(x: number[]): { w: number; p: number } | null {
  const n = x.length;
  if (n < 3 || n > 5000 || flat(x)) return null;
  const s = sorted(x), half = Math.floor(n / 2), a: number[] = [];
  const poly = (c: number[], v: number) => c.reduceRight((t, k) => t * v + k, 0);
  if (n === 3) a.push(Math.SQRT1_2);
  else {
    const m = Array.from({ length: half }, (_, i) => quantile('normal', [0, 1], (i + 1 - 0.375) / (n + 0.25)));
    const all = 2 * m.reduce((t, v) => t + v * v, 0), root = Math.sqrt(all), r = 1 / Math.sqrt(n);
    const first = poly([0, 0.221157, -0.147981, -2.07119, 4.434685, -2.706056], r) - m[0]! / root;
    if (n > 5) {
      const second = poly([0, 0.042981, -0.293762, -1.752461, 5.682633, -3.582633], r) - m[1]! / root;
      const f = Math.sqrt((all - 2 * m[0]! ** 2 - 2 * m[1]! ** 2) / (1 - 2 * first ** 2 - 2 * second ** 2));
      a.push(first, second, ...m.slice(2).map((v) => -v / f));
    } else {
      const f = Math.sqrt((all - 2 * m[0]! ** 2) / (1 - 2 * first ** 2));
      a.push(first, ...m.slice(1).map((v) => -v / f));
    }
  }
  const top = sum(a.map((v, i) => v * (s[n - 1 - i]! - s[i]!)));
  const w = Math.min(1, top ** 2 / squares(s));
  if (n === 3) return { w, p: Math.max(0, Math.min(1, (6 / Math.PI) * (Math.asin(Math.sqrt(w)) - Math.asin(Math.sqrt(0.75))))) };
  let y = Math.log(1 - w), mu: number, sd: number;
  if (n <= 11) {
    const g = -2.273 + 0.459 * n;
    if (y >= g) return { w, p: 1e-99 };
    y = -Math.log(g - y);
    mu = poly([0.544, -0.39978, 0.025054, -6.714e-4], n);
    sd = Math.exp(poly([1.3822, -0.77857, 0.062767, -0.0020322], n));
  } else {
    const l = Math.log(n);
    mu = poly([-1.5861, -0.31082, -0.083751, 0.0038915], l);
    sd = Math.exp(poly([-0.4803, -0.082676, 0.0030302], l));
  }
  return { w, p: normalAbove((y - mu) / sd) };
}
