"""Makes tests/matrix-bank.json: random matrices with answers from SymPy, which is only the examiner.

Run it with `pip install sympy` and `python3 scripts/matrix-bank.py`.
"""
import json, random
import sympy as sp
random.seed(2083)
bank = []
def entry(kind):
    n = random.randint(-6, 9)
    return sp.Rational(n, random.choice([1, 1, 1, 2, 3, 5])) if kind == 'fractions' else sp.Integer(n)
def matrix(r, c, kind='whole', rank=None):
    if rank is not None and rank < min(r, c):
        return matrix(r, rank) * matrix(rank, c)
    return sp.Matrix(r, c, lambda i, j: entry(kind))
text = lambda m: [[str(x) for x in m.row(i)] for i in range(m.rows)]
for i in range(60):
    n = random.randint(1, 5); kind = random.choice(['whole', 'fractions']); weak = random.random() < .2 and n > 1
    a = matrix(n, n, kind, n - 1 if weak else None)
    d = a.det()
    bank.append({'op': 'determinant', 'a': text(a), 'number': str(d)})
    bank.append({'op': 'inverse', 'a': text(a), 'grid': text(a.inv()) if d != 0 else None})
for i in range(60):
    r, c = random.randint(1, 5), random.randint(1, 5)
    a = matrix(r, c, 'whole', random.choice([None, None, max(1, min(r, c) - 1)]))
    bank.append({'op': 'rank', 'a': text(a), 'number': str(a.rank())})
    if random.random() < .5: b = a * matrix(c, 1)
    else: b = matrix(r, 1)
    wide = a.row_join(b)
    kind = 'none' if wide.rank() > a.rank() else 'one' if a.rank() == c else 'endless'
    bank.append({'op': 'solve', 'a': text(a), 'b': text(b), 'kind': kind, 'values': [str(x) for x in a.gauss_jordan_solve(b)[0]] if kind == 'one' else None})
for i in range(40):
    r, k, c = (random.randint(1, 4) for _ in range(3))
    a, b, e = matrix(r, k, 'fractions'), matrix(k, c), matrix(r, k)
    bank.append({'op': 'multiply', 'a': text(a), 'b': text(b), 'grid': text(a * b)})
    bank.append({'op': 'add', 'a': text(a), 'b': text(e), 'grid': text(a + e)})
    bank.append({'op': 'subtract', 'a': text(a), 'b': text(e), 'grid': text(a - e)})
    bank.append({'op': 'transpose', 'a': text(a), 'grid': text(a.T)})
for i in range(60):
    n = random.choice([2, 2, 3])
    a = matrix(n, n)
    if random.random() < .4:
        p = matrix(n, n)
        while p.det() == 0: p = matrix(n, n)
        a = p * sp.diag(*[random.randint(-4, 6) for _ in range(n)]) * p.inv()
    if random.random() < .3: a = (a + a.T) / 2
    roots = sorted({complex(sp.N(z, 20)) for z in a.eigenvals()}, key=lambda z: (z.real, z.imag))
    bank.append({'op': 'eigen', 'a': text(a), 'roots': [[z.real, z.imag] for z in roots]})
json.dump(bank, open('tests/matrix-bank.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(bank))
