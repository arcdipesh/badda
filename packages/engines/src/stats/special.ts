import type { Distribution } from '@badda/core';

/** Natural log of the gamma function (Lanczos). */
export function lnGamma(x: number): number {
  if (x < 0.5) return Math.log(Math.PI / Math.abs(Math.sin(Math.PI * x))) - lnGamma(1 - x);
  // Stirling is steadier for large numbers.
  if (x > 40) return (x - 0.5) * Math.log(x) - x + 0.5 * Math.log(2 * Math.PI) + 1 / (12 * x) - 1 / (360 * x ** 3) + 1 / (1260 * x ** 5) - 1 / (1680 * x ** 7);
  const c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  const y = x - 1, t = y + 7.5;
  let sum = c[0]!;
  for (let i = 1; i < 9; i++) sum += c[i]! / (y + i);
  return 0.5 * Math.log(2 * Math.PI) + (y + 0.5) * Math.log(t) - t + Math.log(sum);
}

/** Incomplete gamma, as [below, above]. Both are worked out directly, so a tiny tail keeps its digits. */
function gammaParts(a: number, x: number): [number, number] {
  if (x <= 0) return [0, 1];
  if (x === Infinity) return [1, 0];
  const front = Math.exp(a * Math.log(x) - x - lnGamma(a));
  if (x < a + 1) {
    let term = 1 / a, sum = term;
    for (let n = 1; n < 100_000; n++) {
      term *= x / (a + n);
      sum += term;
      if (term < sum * 1e-17) break;
    }
    return [front * sum, 1 - front * sum];
  }
  let b = x + 1 - a, c = 1e300, d = 1 / b, h = d;
  for (let i = 1; i < 100_000; i++) {
    const an = -i * (i - a);
    b += 2;
    d = 1 / nonZero(an * d + b);
    c = nonZero(b + an / c);
    h *= d * c;
    if (Math.abs(d * c - 1) < 1e-16) break;
  }
  return [1 - front * h, front * h];
}
const nonZero = (v: number) => (Math.abs(v) < 1e-300 ? 1e-300 : v);

/** Regularised incomplete beta. `y` is 1 − x, given apart so that nothing is lost near 1. */
export function beta(x: number, y: number, a: number, b: number): number {
  if (x <= 0) return 0;
  if (y <= 0) return 1;
  if (x > (a + 1) / (a + b + 2)) return 1 - beta(y, x, b, a);
  const front = Math.exp(lnGamma(a + b) - lnGamma(a) - lnGamma(b) + a * Math.log(x) + b * Math.log(y)) / a;
  let c = 1, d = 1 / nonZero(1 - ((a + b) * x) / (a + 1)), h = d;
  for (let m = 1; m < 100_000; m++) {
    const even = (m * (b - m) * x) / ((a + 2 * m - 1) * (a + 2 * m));
    d = 1 / nonZero(1 + even * d);
    c = nonZero(1 + even / c);
    h *= d * c;
    const odd = (-(a + m) * (a + b + m) * x) / ((a + 2 * m) * (a + 2 * m + 1));
    d = 1 / nonZero(1 + odd * d);
    c = nonZero(1 + odd / c);
    h *= d * c;
    if (Math.abs(d * c - 1) < 1e-16) break;
  }
  return front * h;
}

/* ---- tails: the chance of something at least this extreme ---- */
export const normalAbove = (z: number): number => (z < 0 ? 1 - normalAbove(-z) : 0.5 * gammaParts(0.5, (z * z) / 2)[1]);
export const chiAbove = (x: number, df: number): number => gammaParts(df / 2, x / 2)[1];
export const fAbove = (f: number, a: number, b: number): number => (f <= 0 ? 1 : beta(b / (b + a * f), (a * f) / (b + a * f), b / 2, a / 2));
export const tBoth = (t: number, df: number): number => beta(df / (df + t * t), (t * t) / (df + t * t), df / 2, 0.5);

/** [chance of x or less, chance of more than x]. */
export function parts(dist: Distribution, params: number[], x: number): [number, number] {
  const [a = 0, b = 1] = params;
  switch (dist) {
    case 'normal': { const z = (x - a) / b; return [normalAbove(-z), normalAbove(z)]; }
    case 't': { const half = tBoth(x, a) / 2; return x < 0 ? [half, 1 - half] : [1 - half, half]; }
    case 'chi2': return gammaParts(a / 2, x / 2);
    case 'f': { if (x <= 0) return [0, 1]; const up = fAbove(x, a, b); return [beta((a * x) / (b + a * x), b / (b + a * x), a / 2, b / 2), up]; }
    case 'binomial': {
      const k = Math.floor(x + 1e-9);
      if (k < 0) return [0, 1];
      if (k >= a) return [1, 0];
      return [beta(1 - b, b, a - k, k + 1), beta(b, 1 - b, k + 1, a - k)];
    }
    case 'poisson': {
      const k = Math.floor(x + 1e-9);
      if (k < 0) return [0, 1];
      const [low, high] = gammaParts(k + 1, a);
      return [high, low];
    }
  }
}
export const whole = (dist: Distribution) => dist === 'binomial' || dist === 'poisson';
/** The chance of exactly k, or the height of the curve at x. */
export function height(dist: Distribution, params: number[], x: number): number {
  const [a = 0, b = 1] = params;
  switch (dist) {
    case 'normal': return Math.exp(-0.5 * ((x - a) / b) ** 2) / (b * Math.sqrt(2 * Math.PI));
    case 't': return Math.exp(lnGamma((a + 1) / 2) - lnGamma(a / 2) - ((a + 1) / 2) * Math.log1p((x * x) / a)) / Math.sqrt(a * Math.PI);
    case 'chi2': return x < 0 ? 0 : Math.exp((a / 2 - 1) * Math.log(x || 1e-300) - x / 2 - (a / 2) * Math.LN2 - lnGamma(a / 2));
    case 'f': return x < 0 ? 0 : Math.exp(lnGamma((a + b) / 2) - lnGamma(a / 2) - lnGamma(b / 2) + (a / 2) * Math.log(a / b) + (a / 2 - 1) * Math.log(x || 1e-300) - ((a + b) / 2) * Math.log1p((a * x) / b));
    case 'binomial':
      if (b === 0 || b === 1) return x === a * b ? 1 : 0;
      return x < 0 || x > a ? 0 : Math.exp(lnGamma(a + 1) - lnGamma(x + 1) - lnGamma(a - x + 1) + x * Math.log(b) + (a - x) * Math.log(1 - b));
    case 'poisson': return x < 0 ? 0 : Math.exp(x * Math.log(a) - a - lnGamma(x + 1));
  }
}

/** The value with `p` below it. Halves the gap until nothing is left of it. */
export function quantile(dist: Distribution, params: number[], p: number): number {
  const onlyPositive = !['normal', 't'].includes(dist);
  if (p <= 0) return onlyPositive ? 0 : -Infinity;
  if (p >= 1) return dist === 'binomial' ? params[0]! : Infinity;
  // Work from the nearer tail, where the digits are.
  const past = (x: number) => { const [low, high] = parts(dist, params, x); return p < 0.5 ? low >= p : high <= 1 - p; };
  if (dist === 'normal') { const [m, s] = params as [number, number]; return m + s * search((z) => { const [low, high] = parts('normal', [0, 1], z); return p < 0.5 ? low >= p : high <= 1 - p; }, -40, 40); }
  let lo = onlyPositive ? 0 : -1, hi = 1;
  while (!past(hi) && hi < 1e300) hi *= 2;
  if (!onlyPositive) while (past(lo) && lo > -1e300) lo *= 2;
  if (!whole(dist)) return search(past, lo, hi);
  // Whole numbers: the first one that reaches p, forgiving the last digit.
  let [a, b] = [-1, Math.ceil(hi)];
  while (b - a > 1) {
    const m = Math.floor((a + b) / 2);
    if (parts(dist, params, m)[0] >= p * (1 - 1e-13)) b = m;
    else a = m;
  }
  return b;
}
function search(past: (x: number) => boolean, lo: number, hi: number): number {
  for (let i = 0; i < 2000; i++) {
    const m = (lo + hi) / 2;
    if (m <= lo || m >= hi) break;
    if (past(m)) hi = m;
    else lo = m;
  }
  return (lo + hi) / 2;
}
