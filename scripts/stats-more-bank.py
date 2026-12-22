"""Makes tests/stats-more-bank.json: answers from statsmodels, pingouin and SciPy for the bigger designs. They are only the examiners.

Run it with `pip install statsmodels pingouin scipy pandas` and `python3 scripts/stats-more-bank.py`.
"""
import json, warnings
import numpy as np, pandas as pd, pingouin as pg, scipy.stats as st, statsmodels.api as sm, statsmodels.formula.api as smf
warnings.filterwarnings('ignore')
rng = np.random.default_rng(2083); bank = []
L = lambda x: [float(v) for v in x]
def add(task, values, rows=(), checks=()):
    bank.append({'task': task, 'values': {k: float(v) for k, v in values.items()}, 'rows': [{k: float(v) for k, v in r.items()} for r in rows], 'checks': checks})
for a, b, n, even in [(2, 2, 5, 1), (2, 3, 4, 1), (3, 3, 6, 1), (2, 4, 9, 0), (3, 2, 7, 0), (4, 3, 5, 0), (2, 2, 30, 0), (5, 2, 3, 0)]:
    for _ in range(3):
        d = [(i, j, round(50 + 3 * i - 2 * j + 1.5 * i * j * rng.integers(0, 2) + rng.normal(0, 5), 1)) for i in range(a) for j in range(b) for _ in range(n if even else rng.integers(2, n + 3))]
        d = pd.DataFrame(d, columns=['a', 'b', 'y']); m = smf.ols('y ~ C(a, Sum) * C(b, Sum)', d).fit(); t = sm.stats.anova_lm(m, typ=3); e = t.loc['Residual']
        rows = [{'ss': r['sum_sq'], 'df': r['df'], 'f': r['F'], 'p': r['PR(>F)'], 'eta': r['sum_sq'] / (r['sum_sq'] + e['sum_sq'])} for r in (t.iloc[1], t.iloc[2], t.iloc[3])] + [{'ss': e['sum_sq'], 'df': e['df']}]
        g = [x['y'].to_numpy() for _, x in d.groupby(['a', 'b'])]
        add({'op': 'anova-two', 'y': L(d.y), 'a': L(d.a), 'b': L(d.b)}, {'r2': m.rsquared, 'df': m.df_resid}, rows, [['normal-errors', None, float(st.shapiro(m.resid).pvalue)], ['equal-spread', None, float(st.levene(*g).pvalue)]])
for k, n, ties in [(3, 6, 0), (3, 12, 1), (4, 10, 0), (5, 25, 1), (3, 40, 0), (6, 9, 0)]:
    for _ in range(3):
        base = rng.normal(20, 6, n); x = [np.round(base + rng.normal(0.8 * j * rng.integers(0, 3), 1 + j, n), 0 if ties else 2) for j in range(k)]
        long = pd.DataFrame([(i, j, x[j][i]) for i in range(n) for j in range(k)], columns=['who', 'time', 'y'])
        r = pg.rm_anova(long, dv='y', within='time', subject='who', correction=True, detailed=True); c = {q.lower().replace('-', '_'): q for q in r.columns}
        col = lambda *names: r[next(c[q] for q in names if q in c)].iloc[0]
        chi, p = st.friedmanchisquare(*x)
        add({'op': 'anova-repeated', 'times': [L(v) for v in x]}, {'f': col('f'), 'plain': col('p_unc', 'p_unc'), 'epsilon': col('eps'), 'p': col('p_gg_corr'), 'chi2': chi, 'chiP': p},
            [{'mean': v.mean(), 'sd': v.std(ddof=1)} for v in x] + [{'diff': (x[i] - x[j]).mean(), 'p': st.ttest_rel(x[i], x[j]).pvalue} for i in range(k) for j in range(i + 1, k)])
for n, k in [(20, 1), (40, 1), (60, 2), (120, 3), (400, 5), (1000, 2)]:
    for _ in range(4):
        X = [np.round(rng.normal(rng.integers(0, 2000), rng.uniform(.5, 90), n), 2) if j % 2 == 0 else rng.integers(0, 2, n).astype(float) for j in range(k)]
        z = sum((c - c.mean()) / c.std() * rng.uniform(-1, 1) for c in X) + rng.normal(0, .5)
        y = (rng.random(n) < 1 / (1 + np.exp(-z))).astype(float)
        try:
            mid = np.array([c.mean() for c in X]); m = sm.Logit(y, sm.add_constant(np.column_stack([c - c.mean() for c in X]))).fit(disp=0, method='newton', maxiter=200, tol=1e-14)
        except Exception: continue
        if not m.mle_retvals['converged'] or np.abs(m.params).max() > 20: continue
        w = np.concatenate([[1], -mid]); b0 = w @ m.params; s0 = np.sqrt(w @ m.cov_params() @ w); ci = m.conf_int()
        cox = 1 - np.exp(2 / n * (m.llnull - m.llf))
        add({'op': 'logistic', 'y': L(y), 'x': [L(c) for c in X]}, {'chi2': m.llr, 'p': m.llr_pvalue, 'nagelkerke': cox / (1 - np.exp(2 / n * m.llnull)), 'right': ((m.predict() >= .5) == y).mean(), 'fit': m.llf},
            [{'b': b0, 'se': s0}] + [{'b': m.params[i], 'se': m.bse[i], 'z': m.tvalues[i], 'p': m.pvalues[i], 'or': np.exp(m.params[i]), 'low': np.exp(ci[i][0]), 'high': np.exp(ci[i][1])} for i in range(1, k + 1)])
with open('tests/stats-more-bank.json', 'w') as out:
    out.write('[\n' + ',\n'.join(json.dumps(b, separators=(',', ':')) for b in bank) + '\n]\n')
print(len(bank), sum(len(b['values']) + sum(map(len, b['rows'])) + len(b['checks']) for b in bank))
