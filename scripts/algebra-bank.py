"""Makes tests/algebra-bank.json: problems with answers from SymPy, a separate maths system.

Run it with `pip install sympy` and `python3 scripts/algebra-bank.py`. Badda never uses SymPy; it is only the examiner.
"""
import json, random
import mpmath
import sympy as sp

x = sp.symbols('x', real=True)
sin, cos, tan, ln, exp, sqrt = sp.sin, sp.cos, sp.tan, sp.log, sp.exp, sp.sqrt
SPOTS = [0.37, 0.83, 1.71, 2.6, -0.41, -1.6]
random.seed(2026)
bank = []


def text(e):
    out = sp.sstr(e).replace('**', '^').replace('log(', 'ln(').replace('Abs(', 'abs(').replace('oo', 'inf')
    return out.replace('E', 'e')


def real_at(e, s):
    """Is every part of the formula a real number there? Schoolbooks do not go through √(−1)."""
    for part in sp.preorder_traversal(e):
        v = sp.N(part.subs(x, s))
        if v.has(sp.zoo, sp.nan) or abs(sp.im(v)) > 1e-12:
            return False
    return True


def at_spots(e, of):
    out = []
    for s in SPOTS:
        if not real_at(of, sp.Rational(str(s))):
            out.append(None)
            continue
        try:
            v = complex(sp.N(e.subs(x, sp.Rational(str(s)))))
            out.append(round(v.real, 9) if abs(v.imag) < 1e-12 and abs(v) < 1e9 else None)
        except (TypeError, ValueError):
            out.append(None)
    return out


def derive(e):
    bank.append({'op': 'derive', 'text': text(e), 'at': at_spots(sp.diff(e, x), e)})


def integrate(e):
    # Any right answer has this derivative, so the constant does not matter.
    bank.append({'op': 'integrate', 'text': text(e), 'at': at_spots(e, e)})


def solve(e):
    found = sp.real_roots(sp.Poly(e, x)) if e.is_polynomial(x) else [r for r in sp.solve(e, x) if r.is_real is not False]
    roots = sorted({round(float(sp.N(r)), 7) for r in found})
    bank.append({'op': 'solve', 'text': text(e) + ' = 0', 'roots': roots})


def same(op, e):
    bank.append({'op': op, 'text': text(e), 'at': at_spots(e, e)})


def limit(e, to):
    if to in (sp.oo, -sp.oo):
        v = sp.limit(e, x, to)
    else:
        left, right = sp.limit(e, x, to, '-'), sp.limit(e, x, to, '+')
        if not real_at(e, to - sp.Rational(1, 1000)):
            left = right
        v = right if left == right else None
    none = v is None or isinstance(v, sp.AccumBounds) or v in (sp.zoo, sp.nan)
    bank.append({'op': 'limit', 'text': text(e), 'to': text(sp.sympify(to)), 'value': None if none else 'inf' if v == sp.oo else '-inf' if v == -sp.oo else round(float(v), 9)})


def area(e, a, b):
    v = mpmath.quad(sp.lambdify(x, e, 'mpmath'), [0, 1, 3] if e.has(sp.Abs) else [mpmath.mpf(str(sp.N(a, 30))) if a not in (sp.oo, -sp.oo) else a, mpmath.mpf(str(sp.N(b, 30))) if b not in (sp.oo, -sp.oo) else mpmath.inf])
    bank.append({'op': 'area', 'text': text(e), 'from': text(sp.sympify(a)), 'to': text(sp.sympify(b)), 'value': round(float(v), 7)})


R = sp.Rational
# ---- the kinds found in +2 and bachelor's textbooks ----
for e in [
    x**5 - 3*x**2 + 7, sin(x)*cos(x), x**3*exp(x), ln(sin(x)), sqrt(x**2 + 4), (x**2 + 1)/(x - 3), exp(sin(x)), tan(3*x), sin(x)**3, ln(x)/x, x*ln(x) - x,
    sp.atan(x), sp.asin(x/2), exp(-x**2), cos(sqrt(x)), 1/sqrt(1 - x**2), (3*x + 1)**7, x**2*exp(-3*x)*sin(x), sp.sec(x), sp.cot(x), sin(cos(x)), 2**x, x**sin(x), ln(ln(x)), (sin(x) - cos(x))/(sin(x) + cos(x)),
    sp.sinh(x)*sp.cosh(x), sp.tanh(x), sqrt((1 + x)/(1 - x)), sp.atan((1 + x)/(1 - x)), x**x, ln(x + sqrt(x**2 + 1)), sp.acos(x), sp.csc(2*x), exp(x)/(1 + exp(x)), sin(x)**2*cos(x)**3,
]:
    derive(e)
for e in [
    x**4, 1/x**3, sqrt(x), (x + 1)**2, (2*x + 3)**5, exp(3*x), sin(2*x), cos(5*x + 1), 1/(3*x + 2), 5**x, x*exp(x), x**2*exp(x), x**3*exp(-x), x*sin(x), x**2*cos(3*x), ln(x), x*ln(x), x**2*ln(x), ln(x)**2,
    sp.atan(x), x*sp.atan(x), sp.asin(x), exp(2*x)*sin(3*x), exp(-x)*cos(x), x*exp(x**2), x**2*exp(x**3), x/(x**2 + 1), x**2/(x**3 + 1), cos(x)*exp(sin(x)), ln(x)/x, 1/(x*ln(x)), exp(x)/(1 + exp(x)), exp(sqrt(x))/sqrt(x), sin(ln(x))/x,
    x*sqrt(x**2 + 1), x/sqrt(x**2 + 1), x**3*sqrt(x**2 + 1), sqrt(2*x + 1), x*sqrt(x + 1), x/sqrt(x + 1), 1/(x**2 + 4), 1/(x**2 + 2*x + 5), 1/(4*x**2 + 9), 1/(x**2 - 4), 1/(9 - x**2), 1/sqrt(9 - x**2), 1/sqrt(x**2 + 9), 1/sqrt(x**2 - 1), sqrt(x**2 + 4), sqrt(9 - x**2), 1/sqrt(4*x - x**2), sqrt(x**2 - 9),
    (x + 1)/(x**2 + 2*x + 5), (2*x + 3)/(x**2 + 4*x + 13), 1/((x - 1)*(x + 2)), (3*x + 5)/(x**2 + x - 2), x/((x - 1)*(x - 2)*(x - 3)), 1/(x*(x - 1)**2), x**2/((x - 1)*(x + 1)**2), 1/(x*(x**2 + 1)), (x**2 + 1)/(x**2 - 1), x**3/(x - 1), x**4/(x**2 + 1), 1/(x**3 + 1), 1/(x**4 - 1), (5*x**2 - 3*x + 2)/(x**3 - 2*x**2),
    sin(x)**2, cos(x)**2, sin(x)**3, cos(x)**3, sin(x)**4, sin(x)**2*cos(x)**2, sin(x)**3*cos(x)**2, sin(x)*cos(x), sin(x)**2*cos(x), sin(3*x)*cos(2*x), sin(x)*sin(3*x), cos(2*x)*cos(4*x), tan(x), tan(x)**2, tan(x)**3, sp.cot(x), sp.cot(x)**2, sp.sec(x), sp.sec(x)**2, sp.sec(x)**3, sp.sec(x)**4, sp.sec(x)*tan(x), sp.csc(x), sp.csc(x)**2, tan(x)*sp.sec(x)**2, tan(x)**2*sp.sec(x)**2,
    x*sp.sec(x)**2, x*sin(x)*cos(x), x*sin(x)**2, sin(sqrt(x)), exp(sqrt(x)), ln(x**2 + 1), sp.sinh(x), x*sp.cosh(x), sp.tanh(x), exp(x)/(exp(2*x) + 1), 1/(1 + exp(x)), 1/(sqrt(x) + 1), 1/(1 + sqrt(x)), sin(x)/(1 + cos(x)), cos(x)/(1 + sin(x)**2), sin(x)/cos(x)**3, 1/(sin(x)*cos(x)), x/(x**4 + 1), x**3/(x**4 + 1), x*exp(-x**2/2), 1/(x**2*sqrt(1)), (ln(x))**3/x, sp.atan(x)/(1 + x**2), sp.asin(x)/sqrt(1 - x**2), x**5*exp(x**3), (1 + ln(x))/x, 1/(x*(1 + ln(x)**2)), exp(x)*sqrt(1 + exp(x)), x**2/sqrt(1 - x**2), 1/(1 - cos(x)), 1/(1 + sin(x)), x*2**x, x**(R(1, 3)), (x**2 + 1)**2, (x - 1/x)**2, x**2/(x**2 + 1), x**2/(x**2 + 1)**2, 1/(x**2 + 1)**2,
    1/(2 + cos(x)), 1/(3 + 5*sin(x)), sin(x)/(1 + sin(x)), 1/(sin(x) + cos(x)), 1/(5 + 4*cos(2*x)), 1/(exp(x) - 1), 1/(x*sqrt(x**2 - 1)), sqrt(x**2 + 2*x + 5), x*sp.asin(x), (x + 1)/(x**2 + 1)**2, cos(x)*cos(3*x), sin(1/x)/x**2,
]:
    integrate(e)
for e, to in [
    (sin(x)/x, 0), (sin(5*x)/x, 0), (tan(x)/x, 0), ((1 - cos(x))/x**2, 0), ((exp(x) - 1)/x, 0), (ln(1 + x)/x, 0), ((x**2 - 9)/(x - 3), 3), ((x**3 - 8)/(x - 2), 2), ((sqrt(x) - 2)/(x - 4), 4), ((sqrt(x + 4) - 2)/x, 0), ((1 + 1/x)**x, sp.oo), ((1 + 3/x)**x, sp.oo), ((1 + x)**(1/x), 0), (x*ln(x), 0), (x**x, 0), (x**2*exp(-x), sp.oo), (ln(x)/x, sp.oo), (ln(x)/x, 0), ((3*x**2 - x + 1)/(2*x**2 + 5), sp.oo), ((x + 1)/(x**2 + 1), sp.oo), (x**3/(x + 1), sp.oo), (x**3/(x**2 + 1), -sp.oo),
    (sqrt(x**2 + x) - x, sp.oo), (sqrt(x + 1) - sqrt(x), sp.oo), (1/x, 0), (1/x**2, 0), (sp.Abs(x)/x, 0), (sin(1/x), 0), (x*sin(1/x), 0), (x*sin(1/x), sp.oo), (sin(x)/x, sp.oo), (sin(x), sp.oo), (sp.atan(x), sp.oo), (exp(-x), sp.oo), (exp(x), -sp.oo), ((exp(x) - 1 - x)/x**2, 0), ((x - sin(x))/x**3, 0), ((tan(x) - x)/x**3, 0), (cos(x), 0), (x**2 + 3*x, 2), ((x - 1)/ln(x), 1), (ln(x)/(x - 1), 1), (1/x - 1/sin(x), 0), ((1 - x)*tan(sp.pi*x/2), 1), (sin(3*x)/sin(5*x), 0), ((2**x - 1)/x, 0), ((x**4 - 1)/(x**3 - 1), 1), (1/(x - 2), 2), ((x + 3)/(x - 2)**2, 2), ((1 - cos(2*x))/x**2, 0), (cos(x)**(1/x**2), 0), (exp(1/x), 0), (x/sp.Abs(x), 2), (sqrt(x), 0), (tan(x), sp.pi/2), ((sin(x) - 1)/(x - sp.pi/2), sp.pi/2), (x**2/exp(x), -sp.oo), ((x**2 + sin(x))/x**2, sp.oo), (ln(x), 0), ((x**5 - 32)/(x - 2), 2),
]:
    limit(e, to)
for e, a, b in [
    (x**2, 0, 3), (sin(x), 0, sp.pi), (cos(x), 0, sp.pi/2), (exp(x), 0, 1), (1/x, 1, sp.E), (x*exp(x), 0, 1), (ln(x), 1, 2), (ln(x), 0, 1), (1/(1 + x**2), 0, 1), (1/(1 + x**2), -sp.oo, sp.oo), (exp(-x), 0, sp.oo), (x*exp(-x), 0, sp.oo), (exp(-x**2), 0, 1), (exp(-x**2), 0, sp.oo), (sin(x)**2, 0, sp.pi), (sqrt(4 - x**2), 0, 2), (sqrt(4 - x**2), -2, 2), (1/sqrt(x), 0, 1), (1/x**2, 1, sp.oo), (sin(x)/x, 1, 2), (sp.Abs(x - 1), 0, 3), (x**3 - 4*x, -2, 2), (1/sqrt(1 - x**2), 0, 1), (sin(x**2), 0, 1), (sin(x)*cos(x), 0, sp.pi/2), (x*sin(x), 0, sp.pi), (exp(-x)*sin(x), 0, sp.oo), (1/(x**2 + 2*x + 2), 0, 1), (1/(x*(x + 1)), 1, sp.oo), (1/(2 + cos(x)), 0, 2*sp.pi), (x/(x**2 + 1), 0, 2), (sqrt(1 + x**3), 0, 1), (tan(x), 0, sp.pi/4), (x**2, 3, 0),
]:
    area(e, a, b)
# The area grows without end.
for e, a, b in [(1/x, 0, 1), (1/x**2, -1, 1), (1/x, 1, sp.oo), (tan(x), 0, sp.pi), (1/(x - 2), 0, 3), (1/(x - 1)**2, 0, 3), (sp.sec(x)**2, 0, sp.pi), (1/(x*ln(x)), 2, sp.oo), (1/sqrt(x), 1, sp.oo), (exp(x), 0, sp.oo)]:
    bank.append({'op': 'area', 'text': text(e), 'from': text(sp.sympify(a)), 'to': text(sp.sympify(b)), 'value': None})
for e in [exp(2*x) - 5*exp(x) + 6, exp(x) - 7, ln(x) - 2, ln(2*x - 1) - 3, sqrt(x + 7) - x + 5, sqrt(2*x + 3) - 5, 2**x - 32, 3**(2*x) - 10, sp.Abs(x - 4) - 3, 1/x + 1/(x + 2) - 1, (x + 1)/(x - 1) - 3, x + 1/x - 4, sqrt(x) + x - 6, exp(-x) - R(1, 4), x**R(3, 2) - 8]:
    solve(e)

# ---- made by dice ----
n = lambda lo=-9, hi=9: random.choice([v for v in range(lo, hi + 1) if v])
linear = lambda: n(-5, 5)*x + n()
atoms = [lambda: x**random.randint(1, 4), lambda: sin(n(1, 4)*x), lambda: cos(n(1, 4)*x), lambda: exp(n(-3, 3)*x), lambda: ln(x**2 + n(1, 5)), lambda: sqrt(x**2 + n(1, 9)), linear, lambda: sp.atan(n(1, 3)*x)]
pick = lambda: random.choice(atoms)()
for _ in range(120):
    a, b, c = pick(), pick(), pick()
    derive(random.choice([a*b, a/(b**2 + 1), a + b*c, a*b*c, sin(a), exp(sin(a)) + b, (a + b)**3, a/b if b != 0 else a])*n(-4, 4))
for _ in range(60):
    solve(sp.expand(n(-6, 6)*x**2 + n(-12, 12)*x + n(-12, 12)))
for _ in range(50):
    solve(sp.expand(n(1, 3)*sp.prod([n(1, 3)*x + n() for _ in range(random.choice([2, 3, 3, 4]))])))
for _ in range(30):
    solve(sp.expand(n(1, 3)*x**random.choice([3, 4, 5]) + n(-5, 5)*x**2 + n(-7, 7)*x + n(-7, 7)))
for _ in range(40):
    e = sp.expand(sp.prod([n(1, 4)*x + n() for _ in range(random.choice([2, 3]))])*random.choice([1, x, x**2 + n(1, 5)]))
    same('factor', e)
    same('expand', sp.prod([linear() for _ in range(3)])*random.choice([1, x]))
    top, low = sp.expand((x + n(1, 5))*linear()), sp.expand((x + n(1, 5))*linear())
    same('simplify', top/low)
    integrate((n()*x + n())/(sp.expand((x + n())*(x + n()))))
for _ in range(40):
    integrate(sp.Poly([n() for _ in range(random.randint(1, 3))], x).as_expr()*random.choice([sin(n(1, 5)*x), cos(n(1, 5)*x), exp(n(-3, 3)*x)]))
    integrate((n()*x**2 + n()*x + n())/sp.expand((x + n())*(x**2 + n(1, 9))))
    a = n(-4, 4)
    limit(sp.expand((x - a)*linear())/sp.expand((x - a)*(x + n(5, 9))), a)
    limit(sp.Poly([n() for _ in range(random.randint(2, 4))], x).as_expr()/sp.Poly([n() for _ in range(random.randint(2, 4))], x).as_expr(), random.choice([sp.oo, -sp.oo]))

seen, unique = set(), []
for b in bank:
    k = json.dumps([b['op'], b['text'], b.get('to'), b.get('from')])
    if k not in seen:
        seen.add(k); unique.append(b)
with open('tests/algebra-bank.json', 'w') as f:
    f.write('[\n' + ',\n'.join(json.dumps(b) for b in unique) + '\n]\n')
print(len(unique))
