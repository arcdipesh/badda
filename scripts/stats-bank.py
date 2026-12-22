"""Makes tests/stats-bank.json: statistics worked out by SciPy, statsmodels and pandas.

Run it with `pip install scipy statsmodels pandas` and `python3 scripts/stats-bank.py`. They are only the examiners.
"""
import json
import numpy as np
import pandas as pd
import statsmodels.api as sm
from scipy import stats
from statsmodels.stats.diagnostic import het_breuschpagan
from statsmodels.stats.multitest import multipletests
from statsmodels.stats.outliers_influence import variance_inflation_factor

rng = np.random.default_rng(2026)
bank = []
f = float
L = lambda a: [f(v) for v in a]


def add(task, values=None, rows=None, checks=None):
    bank.append({'task': task, 'values': {k: f(v) for k, v in (values or {}).items()}, 'rows': [{k: f(v) for k, v in r.items()} for r in rows or []], 'checks': [[a, o, f(p)] for a, o, p in checks or []]})


def sample(n, kind=None, digits=None):
    kind = kind or rng.choice(['normal', 'skewed', 'ties', 'large', 'small'])
    x = {'normal': lambda: rng.normal(50, 12, n), 'skewed': lambda: rng.exponential(8, n), 'ties': lambda: rng.integers(1, 6, n).astype(float),
         'large': lambda: rng.normal(1e7, 3e5, n), 'small': lambda: rng.normal(0.002, 0.0007, n)}[kind]()
    return np.round(x, digits if digits is not None else {'normal': 1, 'skewed': 2, 'ties': 0, 'large': 0, 'small': 6}[kind])


def normal(x, of=None):
    return [['normal', of, stats.shapiro(x).pvalue]]


def holm(ps):
    return multipletests(ps, method='holm')[1]


for n in [4, 5, 6, 8, 11, 12, 20, 35, 60, 200, 1500]:
    for level in (0.95, 0.99):
        x = sample(n)
        while np.ptp(x) == 0:
            x = sample(n)
        s = pd.Series(x)
        lo, hi = stats.t.interval(level, n - 1, x.mean(), stats.sem(x))
        add({'op': 'describe', 'x': L(x), 'level': level}, {'n': n, 'sum': x.sum(), 'mean': x.mean(), 'median': np.median(x), 'min': x.min(), 'max': x.max(), 'q1': np.percentile(x, 25), 'q3': np.percentile(x, 75), 'sd': x.std(ddof=1), 'variance': x.var(ddof=1), 'se': stats.sem(x), 'low': lo, 'high': hi, 'skew': s.skew(), 'kurtosis': s.kurt()}, checks=normal(x))
x = np.array([3., 5, 9])
add({'op': 'describe', 'x': L(x)}, {'mean': x.mean(), 'skew': pd.Series(x).skew()}, checks=normal(x))

for n, m in [(5, 5), (8, 12), (15, 9), (30, 41), (120, 95), (6, 40)]:
    for kind in ['normal', 'skewed', 'ties', 'small', 'large']:
        x, y = sample(n, kind), sample(m, kind)
        if kind == 'normal':
            y = np.round(y + 9, 1)
        t = stats.ttest_ind(x, y, equal_var=False); ci = t.confidence_interval()
        add({'op': 't-two', 'x': L(x), 'y': L(y)}, {'t': t.statistic, 'df': t.df, 'p': t.pvalue, 'low': ci.low, 'high': ci.high, 'diff': x.mean() - y.mean()}, checks=[['normal', 0, stats.shapiro(x).pvalue], ['normal', 1, stats.shapiro(y).pvalue]])
        mu = round(f(x.mean()) * 1.05, 6); t = stats.ttest_1samp(x, mu); ci = t.confidence_interval()
        add({'op': 't-one', 'x': L(x), 'mean': mu}, {'t': t.statistic, 'df': n - 1, 'p': t.pvalue, 'low': ci.low - mu, 'high': ci.high - mu})
        z = np.round(x * 1.04 + sample(n, kind) * 0.1, 7); t = stats.ttest_rel(x, z); ci = t.confidence_interval()
        add({'op': 't-paired', 'x': L(x), 'y': L(z)}, {'t': t.statistic, 'df': n - 1, 'p': t.pvalue, 'low': ci.low, 'high': ci.high})
        tied = len(set(x) | set(y)) < n + m
        exact = not tied and min(n, m) <= 8
        u = stats.mannwhitneyu(x, y, method='exact' if exact else 'asymptotic')
        add({'op': 'mann-whitney', 'x': L(x), 'y': L(y)}, {'u': u.statistic, 'p': u.pvalue, 'exact': exact})
        d = x - z
        if np.any(d != 0):
            clean = len(set(np.abs(d))) == n and np.all(d != 0)
            w = stats.wilcoxon(d, method='exact' if clean and n <= 50 else 'asymptotic')
            # Subtraction leaves different last digits, so only cases with clearly separate values are fair.
            gaps = np.diff(np.sort(np.abs(d)))
            if gaps.min() > 1e-9 * np.abs(d).max():
                add({'op': 'wilcoxon', 'x': L(x), 'y': L(z)}, {'w': w.statistic, 'p': w.pvalue})

# Ratings before and after, with ties and people who did not change.
for n in [9, 20, 45, 120]:
    x = sample(n, 'ties'); y = np.clip(x + rng.integers(-1, 3, n), 1, 6)
    w = stats.wilcoxon(x, y, method='asymptotic')
    add({'op': 'wilcoxon', 'x': L(x), 'y': L(y)}, {'w': w.statistic, 'p': w.pvalue})

for sizes in [(6, 7, 8), (12, 12, 12, 12), (30, 25, 41), (5, 5), (60, 80, 40, 50, 30)]:
    for kind in ['normal', 'skewed', 'ties']:
        g = [np.round(sample(n, kind) + i * rng.uniform(0, 4), 2) for i, n in enumerate(sizes)]
        a = stats.f_oneway(*g)
        ij = [(i, j) for i in range(len(g)) for j in range(i + 1, len(g))]
        ps = [stats.ttest_ind(g[i], g[j], equal_var=False).pvalue for i, j in ij]
        rows = [{'mean': v.mean(), 'sd': v.std(ddof=1)} for v in g] + [{'first': i, 'second': j, 'p': p, 'adjusted': q} for (i, j), p, q in zip(ij, ps, holm(ps))]
        add({'op': 'anova', 'groups': [L(v) for v in g]}, {'f': a.statistic, 'p': a.pvalue}, rows, [['equal-spread', None, stats.levene(*g, center='median').pvalue]] + [['normal', i, stats.shapiro(v).pvalue] for i, v in enumerate(g)])
        k = stats.kruskal(*g)
        add({'op': 'kruskal', 'groups': [L(v) for v in g]}, {'h': k.statistic, 'p': k.pvalue})

for shape in [(2, 2), (2, 3), (3, 3), (4, 5), (2, 2), (2, 2), (6, 2)]:
    for size in (4, 15, 90):
        t = rng.integers(1, size + 2, shape)
        c = stats.chi2_contingency(t, correction=False)
        v = {'chi2': c.statistic, 'df': c.dof, 'p': c.pvalue, 'v': stats.contingency.association(t, method='cramer')}
        if shape == (2, 2):
            v['fisher'] = stats.fisher_exact(t).pvalue
        add({'op': 'chi-table', 'table': [L(r) for r in t]}, v, [{f'c{j}': e for j, e in enumerate(r)} for r in c.expected_freq])
for o, e in [([18, 22, 20, 25, 15, 20], None), ([315, 108, 101, 32], [9, 3, 3, 1]), ([44, 56], None), ([10, 20, 30], [1, 2, 4])]:
    ex = np.array(e or [1] * len(o)) / sum(e or [1] * len(o)) * sum(o)
    c = stats.chisquare(o, ex)
    add({'op': 'chi-fit', 'observed': o, **({'expected': e} if e else {})}, {'chi2': c.statistic, 'p': c.pvalue})

for n in [5, 10, 25, 80, 400]:
    for slope in (0, 0.6, -2):
        x = sample(n, 'normal'); y = np.round(slope * x + rng.normal(0, 14, n), 1)
        r = stats.pearsonr(x, y); s = stats.spearmanr(x, y); ci = r.confidence_interval()
        add({'op': 'correlate', 'x': L(x), 'y': L(y)}, {'r': r.statistic, 'p': r.pvalue, 'low': ci.low, 'high': ci.high, 'rho': s.statistic, 'rhoP': s.pvalue})


def regress(y, X):
    A = sm.add_constant(np.column_stack(X), has_constant='add'); m = sm.OLS(y, A).fit(); ci = m.conf_int()
    k = len(X)
    add({'op': 'regress', 'y': L(y), 'x': [L(c) for c in X]}, {'r2': m.rsquared, 'adjusted': m.rsquared_adj, 'f': m.fvalue, 'p': m.f_pvalue, 'df': m.df_resid, 'see': np.sqrt(m.mse_resid)},
        [{'b': m.params[i], 'se': m.bse[i], 't': m.tvalues[i], 'p': m.pvalues[i], 'low': ci[i][0], 'high': ci[i][1], **({'vif': variance_inflation_factor(A, i)} if k > 1 and i else {})} for i in range(k + 1)],
        [['normal-errors', None, stats.shapiro(m.resid).pvalue], ['even-errors', None, het_breuschpagan(m.resid, A)[1]]])


for n, k in [(8, 1), (30, 1), (30, 2), (60, 4), (200, 3), (12, 5)]:
    for _ in range(3):
        X = [sample(n, rng.choice(['normal', 'skewed', 'large'])) for _ in range(k)]
        regress(np.round(sum(rng.normal(0, 1) * c / c.std() for c in X) + rng.normal(20, 1.5, n), 2), X)
years = np.arange(2001, 2027).astype(float)
regress(np.round(1200 + 35.5 * (years - 2000) + rng.normal(0, 40, 26), 1), [years])
long = sm.datasets.longley.load_pandas()
regress(long.endog.to_numpy(float), [long.exog[c].to_numpy(float) for c in long.exog])

for n, k in [(10, 3), (40, 5), (150, 12)]:
    base = rng.normal(3.4, 0.8, n)
    q = [np.clip(np.round(base + rng.normal(0, 0.8, n)), 1, 5) for _ in range(k)]
    d = pd.DataFrame(q).T; alpha = lambda e: e.shape[1] / (e.shape[1] - 1) * (1 - e.var().sum() / e.sum(axis=1).var())
    add({'op': 'reliability', 'items': [L(c) for c in q]}, {'alpha': alpha(d)}, [{'without': alpha(d.drop(columns=c)), 'total': d[c].corr(d.drop(columns=c).sum(axis=1))} for c in d])
    rii = d.sum() / (5 * n)
    add({'op': 'importance', 'items': [L(c) for c in q], 'top': 5}, {}, [{'rii': rii[c], 'mean': d[c].mean(), 'sd': d[c].std(), 'rank': rii.round(12).rank(ascending=False, method='min')[c]} for c in d])

D = {'normal': lambda p: stats.norm(p[0], p[1]), 't': lambda p: stats.t(p[0]), 'chi2': lambda p: stats.chi2(p[0]), 'f': lambda p: stats.f(*p), 'binomial': lambda p: stats.binom(*p), 'poisson': lambda p: stats.poisson(*p)}
for name, params, ats in [
    ('normal', [0, 1], [-9, -3, -1.96, 0, 0.5, 1.645, 4, 8]), ('normal', [100, 15], [60, 100, 131]), ('t', [1], [-50, -2, 0, 3, 200]), ('t', [9], [-2.262, 1, 12]), ('t', [4.37], [-3, 2.1]), ('t', [5000], [1.96, -8]),
    ('chi2', [1], [0.01, 3.841, 60]), ('chi2', [10], [2, 18.307, 90]), ('chi2', [250], [180, 250, 330]), ('f', [1, 1], [0.1, 161, 9000]), ('f', [3, 20], [0.2, 3.098, 40]), ('f', [40, 7], [0.5, 9]), ('f', [6, 900], [1, 12]),
    ('binomial', [10, 0.5], [0, 3, 5, 9, 10]), ('binomial', [400, 0.03], [2, 12, 30]), ('binomial', [20000, 0.4], [7800, 8000, 8300]), ('poisson', [0.3], [0, 1, 6]), ('poisson', [4], [0, 4, 15]), ('poisson', [900], [820, 900, 1010]),
]:
    d = D[name](params)
    for at in ats:
        v = {'below': d.cdf(at), 'above': d.sf(at)}
        if name in ('binomial', 'poisson'):
            v['exactly'] = d.pmf(at)
        add({'op': 'below', 'dist': name, 'params': params, 'at': at}, v)
    for p in (1e-6, 0.01, 0.05, 0.31, 0.5, 0.9, 0.975, 0.9999):
        add({'op': 'value', 'dist': name, 'params': params, 'p': p}, {'value': d.ppf(p)})

with open('tests/stats-bank.json', 'w') as out:
    out.write('[\n' + ',\n'.join(json.dumps(b, separators=(',', ':')) for b in bank) + '\n]\n')
print(len(bank), sum(len(b['values']) + sum(map(len, b['rows'])) + len(b['checks']) for b in bank))
