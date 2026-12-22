import type { StatsAnswer, StatsCheck } from '@badda/core';
import { cut, flat, mean, ranks, shapiro, sorted, squares, sum, variance } from './basics';
import { solve } from './regress';
import { chiAbove, fAbove, normalAbove, quantile, tBoth } from './special';

const fail = (reason: Extract<StatsAnswer, { ok: false }>['reason']): StatsAnswer => ({ ok: false, reason });
const bell = (x: number[]): StatsCheck[] => {
  const s = shapiro(x);
  return s ? [{ about: 'normal-errors', ok: s.p >= 0.05, p: s.p }] : [];
};

/**
 * Two ways to group the same values. Sums of squares are of type III, as SPSS gives them:
 * each effect is judged with the others already in.
 */
export function twoWay(y: number[], a: number[], b: number[]): StatsAnswer {
  const n = y.length;
  if (a.length !== n || b.length !== n) return fail('bad-input');
  const [A, B] = [[...new Set(a)].sort((p, q) => p - q), [...new Set(b)].sort((p, q) => p - q)];
  if (A.length < 2 || B.length < 2) return fail('too-few');
  const cells = A.map((p) => B.map((q) => y.filter((_, i) => a[i] === p && b[i] === q)));
  // An effect of the two together cannot be judged where nobody was asked.
  if (cells.some((r) => r.some((c) => !c.length))) return fail('empty-cell');
  const code = (levels: number[], values: number[]) => levels.slice(1).map((l) => values.map((v) => (v === l ? 1 : v === levels[0] ? -1 : 0)));
  const ca = code(A, a), cb = code(B, b), cab = ca.flatMap((p) => cb.map((q) => p.map((v, i) => v * q[i]!)));
  const left = (...sets: number[][][]) => {
    const fit = solve([y.map(() => 1), ...sets.flat()], y);
    return fit && sum(y.map((v, i) => (v - fit.fitted[i]!) ** 2));
  };
  const df = n - A.length * B.length, sse = sum(cells.flat().map((c) => squares(c)));
  if (df < 1) return fail('too-few');
  if (!(sse > 1e-24 * squares(y))) return fail('no-spread');
  const effect = (without: number | null, df1: number): Record<string, number> => {
    const ss = Math.max(0, (without ?? NaN) - sse), f = ss / df1 / (sse / df);
    return { ss, df: df1, ms: ss / df1, f, p: fAbove(f, df1, df), eta: ss / (ss + sse) };
  };
  const rows = [effect(left(cb, cab), ca.length), effect(left(ca, cab), cb.length), effect(left(ca, cb), cab.length), { ss: sse, df, ms: sse / df }];
  if (rows.some((r) => Number.isNaN(r.ss))) return fail('columns-repeat');
  const rest = y.map((v, i) => v - mean(cells[A.indexOf(a[i]!)]![B.indexOf(b[i]!)]!));
  // Levene's test, around the middle of each cell.
  const apart = cells.flat().map((c) => { const m = cut(sorted(c), 0.5); return c.map((v) => Math.abs(v - m)); });
  const all = apart.flat(), within = sum(apart.map((g) => squares(g))), k = apart.length;
  const lev = (squares(all) - within) / (k - 1) / (within / (n - k)), levP = fAbove(lev, k - 1, n - k);
  return {
    ok: true, values: { n, df, r2: 1 - sse / squares(y) },
    rows: [...rows, ...cells.flatMap((r, i) => r.map((c, j) => ({ first: i, second: j, n: c.length, mean: mean(c), sd: Math.sqrt(variance(c)) })))],
    checks: [...bell(rest), ...(within > 0 && cells.flat().every((c) => c.length > 1) ? [{ about: 'equal-spread', ok: levP >= 0.05, p: levP }] : [])],
  };
}

/** The same people at three times or more. */
export function repeated(times: number[][], byRank: (a: number[], b: number[]) => number): StatsAnswer {
  const k = times.length, n = times[0]?.length ?? 0;
  if (times.some((t) => t.length !== n)) return fail('bad-input');
  if (k < 3 || n < 2) return fail('too-few');
  const people = Array.from({ length: n }, (_, i) => mean(times.map((t) => t[i]!))), means = times.map(mean), all = mean(means);
  const effect = n * sum(means.map((m) => (m - all) ** 2));
  const error = sum(times.flatMap((t, j) => t.map((v, i) => (v - people[i]! - means[j]! + all) ** 2)));
  const df1 = k - 1, df2 = df1 * (n - 1);
  if (!(error > 1e-24 * (effect + error))) return fail('no-spread');
  const f = effect / df1 / (error / df2);
  // Greenhouse and Geisser: how far the changes are from spreading equally, from 1 / (k − 1) to 1.
  const cov = times.map((s, i) => times.map((t, j) => sum(s.map((v, m) => (v - means[i]!) * (t[m]! - means[j]!))) / (n - 1)));
  const rowMean = cov.map(mean), whole = mean(rowMean), centred = cov.map((r, i) => r.map((v, j) => v - rowMean[i]! - rowMean[j]! + whole));
  const epsilon = Math.min(1, sum(centred.map((r, i) => r[i]!)) ** 2 / (df1 * sum(centred.flat().map((v) => v * v))));
  // Friedman's test does the same with ranks.
  const ranked = Array.from({ length: n }, (_, i) => ranks(times.map((t) => t[i]!)));
  const totals = times.map((_, j) => sum(ranked.map((r) => r.rank[j]!)));
  const ties = 1 - sum(ranked.map((r) => r.ties)) / (n * k * (k * k - 1));
  const chi2 = ties > 0 ? ((12 / (n * k * (k + 1))) * sum(totals.map((t) => t * t)) - 3 * n * (k + 1)) / ties : 0;
  const pairs = times.flatMap((s, i) => times.slice(i + 1).map((t, j) => {
    const d = s.map((v, m) => v - t[m]!), se = Math.sqrt(variance(d) / n);
    return { first: i, second: i + 1 + j, diff: mean(d), p: se ? tBoth(mean(d) / se, n - 1) : mean(d) ? 0 : 1, rankP: byRank(s, t), adjusted: 0, rankAdjusted: 0 };
  }));
  // Holm's correction, so that many looks do not find things by luck.
  for (const [from, to] of [['p', 'adjusted'], ['rankP', 'rankAdjusted']] as const) {
    let last = 0;
    [...pairs].sort((a, b) => a[from] - b[from]).forEach((r, i) => { last = Math.max(last, Math.min(1, r[from] * (pairs.length - i))); r[to] = last; });
  }
  return {
    ok: true,
    values: { n, f, df1, df2, plain: fAbove(f, df1, df2), epsilon, p: fAbove(f, df1 * epsilon, df2 * epsilon), eta: effect / (effect + error), chi2, chiP: chiAbove(chi2, df1), kendall: chi2 / (n * df1) },
    rows: [...times.map((t) => ({ n, mean: mean(t), sd: Math.sqrt(variance(t)), median: cut(sorted(t), 0.5) })), ...pairs],
    checks: bell(times.flatMap((t, j) => t.map((v, i) => v - people[i]! - means[j]! + all))),
  };
}

/** What makes "yes" (1) likelier than "no" (0). Fitted by Newton's method. */
export function logistic(y: number[], x: number[][], level: number): StatsAnswer {
  const n = y.length, k = x.length, ones = sum(y);
  if (!k || x.some((c) => c.length !== n) || y.some((v) => v !== 0 && v !== 1)) return fail('bad-input');
  if (n < k + 3) return fail('too-few');
  if (!ones || ones === n || x.some(flat)) return fail('no-spread');
  const middles = x.map(mean), columns = [y.map(() => 1), ...x.map((c, j) => c.map((v) => v - middles[j]!))];
  let b = [Math.log(ones / (n - ones)), ...x.map(() => 0)], fit: NonNullable<ReturnType<typeof solve>> | null = null, before = -Infinity;
  const chance = (at: number[]) => columns[0]!.map((_, i) => 1 / (1 + Math.exp(-sum(columns.map((c, j) => c[i]! * at[j]!)))));
  // Written so that a chance very near 0 or 1 keeps its digits.
  const fits = (at: number[]) => sum(columns[0]!.map((_, i) => { const e = sum(columns.map((c, j) => c[i]! * at[j]!)); return -Math.log1p(Math.exp(y[i] ? -e : e)); }));
  let done = false;
  for (let round = 0; round < 40 && !done; round++) {
    const p = chance(b), w = p.map((v) => Math.sqrt(v * (1 - v)));
    if (w.some((v) => v < 1e-9)) return fail('separates');
    fit = solve(columns.map((c) => c.map((v, i) => v * w[i]!)), y.map((v, i) => (v - p[i]!) / w[i]!));
    if (!fit) return fail('columns-repeat');
    b = b.map((v, j) => v + fit!.b[j]!);
    const now = fits(b);
    done = Math.abs(now - before) < 1e-13 * Math.max(1, Math.abs(now));
    before = now;
  }
  // The chances run to 0 and 1 when a column splits yes from no without a mistake.
  if (!done || !fit || before > -1e-6 * n) return fail('separates');
  const p = chance(b), reach = quantile('normal', [0, 1], (1 + level) / 2);
  const last = solve(columns.map((c) => c.map((v, i) => v * Math.sqrt(p[i]! * (1 - p[i]!)))), y)!;
  const weights = [1, ...middles.map((m) => -m)];
  const zero = sum(weights.flatMap((u, i) => weights.map((v, j) => u * v * last.inverse[i]![j]!)));
  const line = (v: number, spread: number) => {
    const se = Math.sqrt(spread), z = v / se;
    return { b: v, se, z, p: 2 * normalAbove(Math.abs(z)), or: Math.exp(v), low: Math.exp(v - reach * se), high: Math.exp(v + reach * se) };
  };
  const slopes = b.slice(1), none = ones * Math.log(ones / n) + (n - ones) * Math.log(1 - ones / n), chi2 = 2 * (before - none);
  const cox = 1 - Math.exp((2 / n) * (none - before));
  return {
    ok: true,
    values: { n, yes: ones, chi2, df: k, p: chiAbove(chi2, k), fit: before, nagelkerke: cox / (1 - Math.exp((2 / n) * none)), right: sum(p.map((v, i) => Number(v >= 0.5 === (y[i] === 1)))) / n },
    rows: [line(b[0]! - sum(slopes.map((v, j) => v * middles[j]!)), zero), ...slopes.map((v, j) => line(v, last.inverse[j + 1]![j + 1]!))],
    checks: [{ about: 'enough-events', ok: Math.min(ones, n - ones) >= 10 * k }],
  };
}
