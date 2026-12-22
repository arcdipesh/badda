import type { EngineAdapter, StatsAnswer, StatsCheck, StatsTask } from '@badda/core';
import { cut, flat, mean, pearson, rToP, ranks, shapiro, sorted, squares, sum, tReach, variance } from './basics';
import { logistic, repeated, twoWay } from './design';
import { regress } from './regress';
import { chiAbove, fAbove, height, lnGamma, normalAbove, parts, quantile, tBoth, whole } from './special';

const fail = (reason: Extract<StatsAnswer, { ok: false }>['reason']): StatsAnswer => ({ ok: false, reason });
const normal = (x: number[], of?: number): StatsCheck[] => {
  const s = shapiro(x);
  return s ? [{ about: 'normal', of, ok: s.p >= 0.05, p: s.p }] : [];
};
const summary = (x: number[]) => ({ n: x.length, mean: mean(x), sd: Math.sqrt(variance(x)), median: cut(sorted(x), 0.5) });

function describe(x: number[], level: number): StatsAnswer {
  const n = x.length;
  if (!n) return fail('too-few');
  const s = sorted(x), m = mean(x), v: Record<string, number> = { n, sum: sum(x), mean: m, median: cut(s, 0.5), min: s[0]!, max: s[n - 1]!, q1: cut(s, 0.25), q3: cut(s, 0.75) };
  const counts = new Map<number, number>();
  x.forEach((a) => counts.set(a, (counts.get(a) ?? 0) + 1));
  const most = Math.max(...counts.values()), modes = [...counts].filter(([, c]) => c === most);
  if (most > 1 && modes.length === 1) v.mode = modes[0]![0];
  if (n > 1) {
    const sd = Math.sqrt(variance(x)), se = sd / Math.sqrt(n), reach = tReach(n - 1, level) * se;
    Object.assign(v, { sd, variance: sd * sd, se, low: m - reach, high: m + reach });
    if (m !== 0) v.cv = Math.abs(sd / m);
    if (!flat(x)) {
      const z = (k: number) => sum(x.map((a) => ((a - m) / sd) ** k));
      if (n > 2) v.skew = (n / ((n - 1) * (n - 2))) * z(3);
      if (n > 3) v.kurtosis = ((n * (n + 1)) / ((n - 1) * (n - 2) * (n - 3))) * z(4) - (3 * (n - 1) ** 2) / ((n - 2) * (n - 3));
    }
  }
  return { ok: true, values: v, checks: normal(x) };
}

function tOne(x: number[], against: number, level: number): StatsAnswer {
  if (x.length < 2) return fail('too-few');
  if (flat(x)) return fail('no-spread');
  const { n, mean: m, sd } = summary(x), se = sd / Math.sqrt(n), df = n - 1, t = (m - against) / se, reach = tReach(df, level) * se;
  return { ok: true, values: { t, df, p: tBoth(t, df), diff: m - against, se, low: m - against - reach, high: m - against + reach, d: (m - against) / sd }, rows: [summary(x)], checks: normal(x) };
}
/** Welch's test: it does not ask for equal spread. */
function welch(x: number[], y: number[], level: number) {
  const [a, b] = [summary(x), summary(y)], [va, vb] = [a.sd ** 2 / a.n, b.sd ** 2 / b.n], se = Math.sqrt(va + vb), diff = a.mean - b.mean;
  const df = (va + vb) ** 2 / (va ** 2 / (a.n - 1) + vb ** 2 / (b.n - 1)), t = diff / se, reach = tReach(df, level) * se;
  const pooled = Math.sqrt(((a.n - 1) * a.sd ** 2 + (b.n - 1) * b.sd ** 2) / (a.n + b.n - 2));
  return { t, df, p: tBoth(t, df), diff, se, low: diff - reach, high: diff + reach, d: diff / pooled };
}

/** How many ways to get each rank sum: rows of a table that is filled one person at a time. */
function rankWays(sizes: number[], pick: number | null): number[] {
  const top = sum(sizes);
  if (pick === null) {
    const ways = Array<number>(top + 1).fill(0);
    ways[0] = 1;
    for (const s of sizes) for (let t = top; t >= s; t--) ways[t]! += ways[t - s]!;
    return ways;
  }
  const table = Array.from({ length: pick + 1 }, () => new Map<number, number>());
  table[0]!.set(0, 1);
  for (const s of sizes) for (let k = pick; k > 0; k--) for (const [t, w] of table[k - 1]!) table[k]!.set(t + s, (table[k]!.get(t + s) ?? 0) + w);
  const out: number[] = Array(top + 1).fill(0);
  table[pick]!.forEach((w, t) => (out[t] = w));
  return out;
}
const bothTails = (ways: number[], at: number) => {
  const all = sum(ways), low = sum(ways.slice(0, at + 1)) / all, high = sum(ways.slice(at)) / all;
  return Math.min(1, 2 * Math.min(low, high));
};

function mannWhitney(x: number[], y: number[]): StatsAnswer {
  const [n, m] = [x.length, y.length], N = n + m;
  if (n < 1 || m < 1) return fail('too-few');
  const { rank, ties } = ranks([...x, ...y]), r = sum(rank.slice(0, n)), u = r - (n * (n + 1)) / 2;
  if (flat([...x, ...y])) return fail('no-spread');
  let p: number;
  const exact = !ties && Math.min(n, m) <= 8 && N <= 200;
  if (exact) {
    const [few, from] = n <= m ? [n, r] : [m, (N * (N + 1)) / 2 - r];
    p = bothTails(rankWays(Array.from({ length: N }, (_, i) => i + 1), few), Math.round(from));
  } else {
    const sd = Math.sqrt(((n * m) / 12) * (N + 1 - ties / (N * (N - 1))));
    p = Math.min(1, 2 * normalAbove((Math.max(u, n * m - u) - (n * m) / 2 - 0.5) / sd));
  }
  return { ok: true, values: { u, p, exact: exact ? 1 : 0, effect: (2 * u) / (n * m) - 1 }, rows: [summary2(x), summary2(y)] };
}
const summary2 = (x: number[]) => (x.length > 1 ? summary(x) : { n: 1, mean: x[0]!, sd: 0, median: x[0]! });

function wilcoxon(x: number[], y: number[]): StatsAnswer {
  const d = x.map((v, i) => v - y[i]!), used = d.filter((v) => v !== 0), n = used.length;
  if (!n) return fail('no-spread');
  const { rank, ties } = ranks(used.map(Math.abs)), up = sum(rank.filter((_, i) => used[i]! > 0)), all = (n * (n + 1)) / 2, w = Math.min(up, all - up);
  const exact = !ties && n === d.length && n <= 50;
  const p = exact ? bothTails(rankWays(Array.from({ length: n }, (_, i) => i + 1), null), Math.round(up))
    : Math.min(1, 2 * normalAbove(Math.abs(up - all / 2) / Math.sqrt((n * (n + 1) * (2 * n + 1)) / 24 - ties / 48)));
  return { ok: true, values: { w, p, n, exact: exact ? 1 : 0, effect: (2 * up) / all - 1 }, rows: [summary2(x), summary2(y)] };
}

/** Do the groups spread alike? Brown and Forsythe's version of Levene's test. */
function spread(groups: number[][]): StatsCheck[] {
  const apart = groups.map((g) => { const m = cut(sorted(g), 0.5); return g.map((v) => Math.abs(v - m)); });
  const a = between(apart);
  return a.within > 0 ? [{ about: 'equal-spread', ok: a.p >= 0.05, p: a.p }] : [];
}
function between(groups: number[][]) {
  const all = groups.flat(), m = mean(all), k = groups.length, df1 = k - 1, df2 = all.length - k;
  const between_ = sum(groups.map((g) => g.length * (mean(g) - m) ** 2)), within = sum(groups.map((g) => squares(g)));
  const f = between_ / df1 / (within / df2);
  return { f, df1, df2, p: fAbove(f, df1, df2), between: between_, within, eta2: between_ / (between_ + within) };
}
/** Every pair, with Holm's correction so that many looks do not find things by luck. */
function pairs(groups: number[][], test: (a: number[], b: number[]) => { p: number } & Record<string, number>) {
  const list = groups.flatMap((g, i) => groups.slice(i + 1).map((h, k) => ({ first: i, second: i + 1 + k, ...test(g, h), adjusted: 0 })));
  let last = 0;
  [...list].sort((a, b) => a.p - b.p).forEach((r, i) => { last = Math.max(last, Math.min(1, r.p * (list.length - i))); r.adjusted = last; });
  return list;
}
function anova(groups: number[][], level: number): StatsAnswer {
  if (groups.length < 2 || groups.some((g) => g.length < 2)) return fail('too-few');
  const a = between(groups);
  if (!(a.within > 1e-24 * (a.within + a.between))) return fail('no-spread');
  const apart = groups.every((g) => !flat(g)) ? pairs(groups, (x, y) => { const w = welch(x, y, level); return { diff: w.diff, p: w.p }; }) : [];
  return { ok: true, values: a, rows: [...groups.map(summary), ...apart], checks: [...groups.flatMap((g, i) => normal(g, i)), ...spread(groups)] };
}
function kruskal(groups: number[][]): StatsAnswer {
  if (groups.length < 2 || groups.some((g) => !g.length)) return fail('too-few');
  const all = groups.flat(), N = all.length, { rank, ties } = ranks(all);
  if (flat(all)) return fail('no-spread');
  let at = 0;
  const parts_ = groups.map((g) => sum(rank.slice(at, (at += g.length))) ** 2 / g.length);
  const h = ((12 / (N * (N + 1))) * sum(parts_) - 3 * (N + 1)) / (1 - ties / (N ** 3 - N)), df = groups.length - 1;
  const apart = pairs(groups, (x, y) => { const m = mannWhitney(x, y); return { diff: cut(sorted(x), 0.5) - cut(sorted(y), 0.5), p: m.ok ? m.values.p! : 1 }; });
  return { ok: true, values: { h, df, p: chiAbove(h, df), effect: Math.max(0, (h - df) / (N - 1 - df)) }, rows: [...groups.map(summary2), ...apart] };
}

function chiTable(table: number[][]): StatsAnswer {
  if (table.some((r) => r.length !== table[0]!.length || r.some((v) => !(v >= 0)))) return fail('bad-input');
  // Empty rows and columns say nothing.
  const down = table[0]!.map((_, j) => sum(table.map((r) => r[j]!)));
  const t = table.filter((r) => sum(r) > 0).map((r) => r.filter((_, j) => down[j]! > 0));
  if (t.length < 2 || t[0]!.length < 2) return fail('too-few');
  const across = t.map(sum), downs = t[0]!.map((_, j) => sum(t.map((r) => r[j]!))), n = sum(across);
  const expected = t.map((_, i) => downs.map((d) => (across[i]! * d) / n));
  const chi2 = sum(t.flatMap((r, i) => r.map((v, j) => (v - expected[i]![j]!) ** 2 / expected[i]![j]!))), df = (t.length - 1) * (downs.length - 1);
  const small = expected.flat().filter((e) => e < 5).length / (t.length * downs.length);
  const values: Record<string, number> = { chi2, df, p: chiAbove(chi2, df), n, v: Math.sqrt(chi2 / (n * Math.min(t.length - 1, downs.length - 1))) };
  if (t.length === 2 && downs.length === 2 && t.flat().every(Number.isInteger)) values.fisher = fisher(t);
  return { ok: true, values, rows: expected.map((r) => Object.fromEntries(r.map((e, j) => [`c${j}`, e]))), checks: [{ about: 'enough-expected', ok: small <= 0.2 && expected.flat().every((e) => e >= 1) }] };
}
function fisher(t: number[][]): number {
  const [[a, b], [c, d]] = t as [[number, number], [number, number]];
  const [r, s, k, n] = [a + b, c + d, a + c, a + b + c + d];
  const choose = (m: number, q: number) => lnGamma(m + 1) - lnGamma(q + 1) - lnGamma(m - q + 1);
  const chance = (x: number) => Math.exp(choose(r, x) + choose(s, k - x) - choose(n, k));
  const seen = chance(a) * (1 + 1e-7), all = [];
  for (let x = Math.max(0, k - s); x <= Math.min(r, k); x++) all.push(chance(x));
  return Math.min(1, sum(all.filter((p) => p <= seen)));
}
function chiFit(observed: number[], expected?: number[]): StatsAnswer {
  const n = sum(observed);
  if (observed.length < 2 || !(n > 0)) return fail('too-few');
  if (observed.some((v) => !(v >= 0)) || (expected && (expected.length !== observed.length || expected.some((v) => !(v > 0))))) return fail('bad-input');
  // Expected values may be counts, shares or ratios such as 9:3:3:1.
  const whole_ = expected ? sum(expected) : 1, e = observed.map((_, i) => (expected ? (expected[i]! / whole_) * n : n / observed.length));
  const chi2 = sum(observed.map((o, i) => (o - e[i]!) ** 2 / e[i]!)), df = observed.length - 1;
  return { ok: true, values: { chi2, df, p: chiAbove(chi2, df), n }, rows: e.map((v, i) => ({ observed: observed[i]!, expected: v })), checks: [{ about: 'enough-expected', ok: e.every((v) => v >= 5) }] };
}

function correlate(x: number[], y: number[], level: number): StatsAnswer {
  const n = x.length;
  if (n !== y.length) return fail('bad-input');
  if (n < 3) return fail('too-few');
  if (flat(x) || flat(y)) return fail('no-spread');
  const r = pearson(x, y), rho = pearson(ranks(x).rank, ranks(y).rank);
  const values: Record<string, number> = { r, p: rToP(r, n), rho, rhoP: rToP(rho, n), n, df: n - 2 };
  if (n > 3 && Math.abs(r) < 1) {
    const reach = quantile('normal', [0, 1], (1 + level) / 2) / Math.sqrt(n - 3);
    Object.assign(values, { low: Math.tanh(Math.atanh(r) - reach), high: Math.tanh(Math.atanh(r) + reach) });
  }
  return { ok: true, values, checks: [...normal(x, 0), ...normal(y, 1)] };
}

function reliability(items: number[][]): StatsAnswer {
  const k = items.length, n = items[0]?.length ?? 0;
  if (k < 2 || n < 2) return fail('too-few');
  if (items.some((i) => i.length !== n)) return fail('bad-input');
  const total = (list: number[][]) => list[0]!.map((_, r) => sum(list.map((i) => i[r]!)));
  const alpha = (list: number[][]) => (list.length / (list.length - 1)) * (1 - sum(list.map(variance)) / variance(total(list)));
  if (flat(total(items))) return fail('no-spread');
  return {
    ok: true, values: { alpha: alpha(items), k, n },
    rows: items.map((item, i) => {
      const others = items.filter((_, j) => j !== i), rest = total(others);
      return { mean: mean(item), sd: Math.sqrt(variance(item)), ...(flat(item) || flat(rest) ? {} : { total: pearson(item, rest) }), ...(k > 2 && !flat(rest) ? { without: alpha(others) } : {}) };
    }),
  };
}
function importance(items: number[][], top: number): StatsAnswer {
  if (!items.length || items.some((i) => !i.length)) return fail('too-few');
  if (!(top > 0) || items.some((i) => i.some((v) => v < 0 || v > top))) return fail('bad-input');
  const rows = items.map((i) => ({ n: i.length, mean: mean(i), sd: i.length > 1 ? Math.sqrt(variance(i)) : 0, rii: sum(i) / (top * i.length), rank: 0 }));
  rows.forEach((r) => (r.rank = 1 + rows.filter((o) => o.rii > r.rii + 1e-12).length));
  return { ok: true, values: { k: items.length, top }, rows };
}

function paramsOk(dist: string, [a = NaN, b = NaN]: number[]): boolean {
  if (dist === 'normal') return Number.isFinite(a) && b > 0 && b < Infinity;
  if (dist === 'f') return a > 0 && b > 0 && a < 1e9 && b < 1e9;
  if (dist === 'binomial') return Number.isInteger(a) && a > 0 && a <= 1e7 && b >= 0 && b <= 1;
  return a > 0 && a < 1e7;
}

export function analyse(task: StatsTask): StatsAnswer {
  const level = task.level ?? 0.95;
  if (!(level > 0 && level < 1)) return fail('bad-input');
  const lists = [('x' in task && Array.isArray(task.x) ? task.x : []), ('y' in task ? task.y : []), ('groups' in task ? task.groups : []), ('items' in task ? task.items : []), ('times' in task ? task.times : [])].flat(2) as number[];
  if (lists.some((v) => !Number.isFinite(v))) return fail('bad-input');
  switch (task.op) {
    case 'describe': return describe(task.x, level);
    case 't-one': return tOne(task.x, task.mean, level);
    case 't-two': {
      const { x, y } = task;
      if (x.length < 2 || y.length < 2) return fail('too-few');
      if (flat(x) && flat(y)) return fail('no-spread');
      return { ok: true, values: welch(x, y, level), rows: [summary(x), summary(y)], checks: [...normal(x, 0), ...normal(y, 1)] };
    }
    case 't-paired': {
      if (task.x.length !== task.y.length) return fail('bad-input');
      const r = tOne(task.x.map((v, i) => v - task.y[i]!), 0, level);
      return r.ok ? { ...r, rows: [summary(task.x), summary(task.y)], checks: r.checks!.map((c) => ({ ...c, about: 'normal-differences' })) } : r;
    }
    case 'mann-whitney': return mannWhitney(task.x, task.y);
    case 'wilcoxon': return task.x.length === task.y.length ? wilcoxon(task.x, task.y) : fail('bad-input');
    case 'anova': return anova(task.groups, level);
    case 'kruskal': return kruskal(task.groups);
    case 'chi-table': return task.table.length ? chiTable(task.table) : fail('too-few');
    case 'chi-fit': return chiFit(task.observed, task.expected);
    case 'correlate': return correlate(task.x, task.y, level);
    case 'anova-two': return twoWay(task.y, task.a, task.b);
    case 'anova-repeated': return repeated(task.times, (a, b) => { const w = wilcoxon(a, b); return w.ok ? w.values.p! : 1; });
    case 'logistic': return logistic(task.y, task.x, level);
    case 'regress': return regress(task.y, task.x, level);
    case 'reliability': return reliability(task.items);
    case 'importance': return importance(task.items, task.top);
    case 'below': {
      if (!paramsOk(task.dist, task.params) || Number.isNaN(task.at)) return fail('bad-input');
      const [below, above] = parts(task.dist, task.params, task.at), exactly = whole(task.dist) && Number.isInteger(task.at) ? height(task.dist, task.params, task.at) : 0;
      return { ok: true, values: { below, above, ...(whole(task.dist) ? { exactly, atLeast: Math.min(1, above + exactly) } : {}) } };
    }
    case 'value': {
      if (!paramsOk(task.dist, task.params) || !(task.p > 0 && task.p < 1)) return fail('bad-input');
      return { ok: true, values: { value: quantile(task.dist, task.params, task.p) } };
    }
    case 'sample-size': {
      const { margin, share, population } = task;
      if (!(margin > 0 && margin < 1) || !(share > 0 && share < 1) || (population !== undefined && !(population >= 1))) return fail('bad-input');
      const z = quantile('normal', [0, 1], (1 + level) / 2), many = (z * z * share * (1 - share)) / margin ** 2;
      const up = (v: number) => Math.ceil(v - 1e-9);
      return { ok: true, values: { z, many: up(many), ...(population ? { needed: up(many / (1 + (many - 1) / population)), yamane: up(population / (1 + population * margin ** 2)) } : { needed: up(many) }) } };
    }
  }
}

/** Badda's own classic statistics, checked number by number against SciPy and statsmodels. */
export const classicStats: EngineAdapter<'stats'> = {
  slot: 'stats',
  info: { id: 'classic', version: '1', name: 'Badda statistics', licence: 'Apache-2.0', downloadBytes: 0 },
  supports: () => true,
  load: async () => ({ run: async (task) => analyse(task) }),
};
