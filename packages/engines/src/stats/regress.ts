import type { StatsAnswer } from '@badda/core';
import { flat, mean, shapiro, squares, sum, tReach, variance } from './basics';
import { chiAbove, fAbove, tBoth } from './special';

/** Least squares by Householder reflections. Null when one column can be made from the others. */
export function solve(columns: number[][], y: number[]): { b: number[]; inverse: number[][]; fitted: number[] } | null {
  const n = y.length, k = columns.length;
  // Same scale for every column, so that "metres" and "crore" get the same care.
  const scale = columns.map((c) => Math.sqrt(sum(c.map((v) => v * v))) || 1);
  const a = columns.map((c, j) => c.map((v) => v / scale[j]!)), z = [...y];
  const diagonal: number[] = [];
  for (let j = 0; j < k; j++) {
    const col = a[j]!, size = Math.sqrt(sum(col.slice(j).map((v) => v * v)));
    if (size < 1e-10) return null;
    const alpha = col[j]! > 0 ? -size : size;
    const v = col.slice(j);
    v[0]! -= alpha;
    const vv = sum(v.map((t) => t * t));
    diagonal.push(alpha);
    const turn = (target: number[]) => {
      const s = (2 * sum(v.map((t, i) => t * target[j + i]!))) / vv;
      v.forEach((t, i) => (target[j + i]! -= s * t));
    };
    for (let m = j + 1; m < k; m++) turn(a[m]!);
    turn(z);
  }
  const R = (i: number, j: number) => (i === j ? diagonal[i]! : a[j]![i]!);
  const back = (right: number[]) => {
    const out: number[] = Array(k).fill(0);
    for (let i = k - 1; i >= 0; i--) out[i] = (right[i]! - sum(out.slice(i + 1).map((v, m) => R(i, i + 1 + m) * v))) / R(i, i);
    return out;
  };
  const b = back(z.slice(0, k)).map((v, j) => v / scale[j]!);
  // (XᵀX)⁻¹ = R⁻¹R⁻ᵀ
  const inv = Array.from({ length: k }, (_, j) => back(Array.from({ length: k }, (__, i) => (i === j ? 1 : 0))));
  const inverse = Array.from({ length: k }, (_, i) => Array.from({ length: k }, (__, j) => sum(inv.map((c) => c[i]! * c[j]!)) / (scale[i]! * scale[j]!)));
  const fitted = Array.from({ length: n }, (_, r) => sum(columns.map((c, j) => c[r]! * b[j]!)));
  return { b, inverse, fitted };
}

const share = (y: number[], x: number[][]): number => {
  const fit = solve([y.map(() => 1), ...x], y);
  return fit ? 1 - sum(y.map((v, i) => (v - fit.fitted[i]!) ** 2)) / squares(y) : 1;
};

export function regress(y: number[], x: number[][], level: number): StatsAnswer {
  const n = y.length, k = x.length, df = n - k - 1;
  if (!k || x.some((c) => c.length !== n)) return { ok: false, reason: 'bad-input' };
  if (df < 1) return { ok: false, reason: 'too-few' };
  if (flat(y) || x.some(flat)) return { ok: false, reason: 'no-spread' };
  // Centring first keeps large values, such as years, from hiding the slope.
  const middles = x.map(mean), centred = x.map((c, j) => c.map((v) => v - middles[j]!)), my = mean(y);
  const fit = solve([y.map(() => 1), ...centred], y);
  if (!fit) return { ok: false, reason: 'columns-repeat' };
  const slopes = fit.b.slice(1), intercept = fit.b[0]! - sum(slopes.map((b, j) => b * middles[j]!));
  const rest = y.map((v, i) => v - fit.fitted[i]!), sse = sum(rest.map((v) => v * v)), sst = squares(y, my);
  const mse = sse / df, reach = tReach(df, level);
  const perfect = sse <= 1e-24 * sst;
  // Turn "at the average x" back into "at x = 0".
  const w = [1, ...middles.map((m) => -m)];
  const zero = sum(w.flatMap((a, i) => w.map((b, j) => a * b * fit.inverse[i]![j]!)));
  const line = (b: number, v: number) => {
    const se = Math.sqrt(mse * v), t = b / se;
    return { b, se, t, p: tBoth(t, df), low: b - reach * se, high: b + reach * se };
  };
  const rows: Record<string, number>[] = [line(intercept, zero), ...slopes.map((b, j) => ({
    ...line(b, fit.inverse[j + 1]![j + 1]!), beta: b * Math.sqrt(variance(x[j]!) / variance(y)),
    ...(k > 1 ? { vif: 1 / (1 - share(x[j]!, x.filter((_, m) => m !== j))) } : {}),
  }))];
  const r2 = 1 - sse / sst, f = (sst - sse) / k / mse;
  const checks = [];
  if (!perfect) {
    const normal = shapiro(rest), even = share(rest.map((v) => v * v), x) * n;
    if (normal) checks.push({ about: 'normal-errors', ok: normal.p >= 0.05, p: normal.p });
    if (!flat(rest.map((v) => v * v))) checks.push({ about: 'even-errors', ok: chiAbove(even, k) >= 0.05, p: chiAbove(even, k) });
  }
  if (k > 1) checks.push({ about: 'columns-overlap', ok: rows.slice(1).every((r) => r.vif! < 10) });
  return { ok: true, values: { n, df, r2, adjusted: 1 - ((1 - r2) * (n - 1)) / df, f, df1: k, p: fAbove(f, k, df), see: Math.sqrt(mse) }, rows, checks };
}
