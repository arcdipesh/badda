import { E, INF, PI, add, fn, mul, neg, num, over, pow, sym, type Expr } from './expr';

export class BadSyntax extends Error {}

const NAMES: Record<string, string> = {
  arcsin: 'asin', arccos: 'acos', arctan: 'atan', asin: 'asin', acos: 'acos', atan: 'atan', sinh: 'sinh', cosh: 'cosh', tanh: 'tanh',
  sin: 'sin', cos: 'cos', tan: 'tan', cot: 'cot', sec: 'sec', csc: 'csc', cosec: 'csc', ln: 'ln', log: 'log', exp: 'exp', sqrt: 'sqrt', cbrt: 'cbrt', abs: 'abs',
};
const WORDS = [...Object.keys(NAMES), 'infinity', 'inf', 'pi'].sort((a, b) => b.length - a.length);
const RAISED = '⁰¹²³⁴⁵⁶⁷⁸⁹';

function tokenize(text: string): string[] {
  const clean = text.normalize('NFC').toLowerCase()
    .replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x0966))
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, (run) => `^(${[...run].map((c) => RAISED.indexOf(c)).join('')})`)
    .replace(/[−–—]/g, '-').replace(/[×·∙⋅]/g, '*').replace(/÷/g, '/').replace(/\*\*/g, '^').replace(/√/g, 'sqrt').replace(/π/g, 'pi').replace(/∞/g, 'inf').replace(/[[{]/g, '(').replace(/[\]}]/g, ')');
  const out: string[] = [];
  for (let i = 0; i < clean.length;) {
    const rest = clean.slice(i);
    const number = /^(\d+(\.\d+)?|\.\d+)/.exec(rest)?.[0];
    const word = WORDS.find((w) => rest.startsWith(w));
    if (number) out.push(number);
    else if (word) out.push(word);
    else if (/^\s/.test(rest)) { i++; continue; }
    else if (/^[a-z+\-*/^()=,|!]/.test(rest)) out.push(rest[0]!);
    else throw new BadSyntax();
    i += out.at(-1)!.length;
  }
  return out;
}

/** Reads one formula, or an equation when `=` is there. "2x sin 3x" works as written by hand. */
export function parse(text: string): Expr {
  const tokens = tokenize(text);
  if (tokens.length > 400) throw new BadSyntax();
  let at = 0, bars = 0;
  const peek = () => tokens[at] ?? '';
  const take = (t: string) => (peek() === t ? (at++, true) : false);
  const isName = (t: string) => t in NAMES;
  const startsFactor = (t: string) => /^[\d.(a-z]/.test(t) || (t === '|' && !bars);

  function sum(): Expr {
    let left = product();
    for (;;) {
      if (take('+')) left = add(left, product());
      else if (take('-')) left = add(left, neg(product()));
      else return left;
    }
  }
  function product(): Expr {
    let left = signed();
    for (;;) {
      if (take('*')) left = mul(left, signed());
      else if (take('/')) left = over(left, signed());
      else if (startsFactor(peek())) left = mul(left, power());
      else return left;
    }
  }
  function signed(): Expr {
    if (take('-')) return neg(signed());
    if (take('+')) return signed();
    return power();
  }
  function power(): Expr {
    const base = single();
    return take('^') ? pow(base, exponent()) : base;
  }
  function exponent(): Expr {
    if (take('-')) return neg(exponent());
    const base = single();
    return take('^') ? pow(base, exponent()) : base;
  }
  /** What a function without brackets covers: "sin 2x cos x" is sin(2x)·cos(x). */
  function bare(): Expr {
    if (take('-')) return neg(bare());
    let inside = power();
    while (startsFactor(peek()) && !isName(peek()) && peek() !== '(' && peek() !== '|') inside = mul(inside, power());
    return inside;
  }
  function single(): Expr {
    const t = peek();
    at++;
    if (/^[\d.]/.test(t)) {
      const [whole = '', part = ''] = t.split('.');
      return num(BigInt((whole + part) || '0'), 10n ** BigInt(part.length));
    }
    if (t === '(') {
      const inside = sum();
      if (!take(')')) throw new BadSyntax();
      return inside;
    }
    if (t === '|') {
      bars++;
      const inside = sum();
      bars--;
      if (!take('|')) throw new BadSyntax();
      return fn('abs', inside);
    }
    if (isName(t)) {
      const name = NAMES[t]!;
      let raised: Expr | null = null;
      if (take('^')) raised = exponent();
      let arg: Expr;
      if (peek() === '(') arg = single();
      else if (startsFactor(peek()) || peek() === '-') arg = bare();
      else throw new BadSyntax();
      // sin⁻¹ x is the inverse, sin² x is a square.
      if (raised && raised.k === 'num' && raised.n === -1n && raised.d === 1n && ['sin', 'cos', 'tan'].includes(name)) return fn(`a${name}`, arg);
      return raised ? pow(fn(name, arg), raised) : fn(name, arg);
    }
    if (t === 'pi') return PI;
    if (t === 'inf' || t === 'infinity') return INF;
    if (t === 'e') return E;
    if (/^[a-z]$/.test(t)) return sym(t);
    throw new BadSyntax();
  }

  const left = sum();
  const right = take('=') ? sum() : null;
  if (at < tokens.length) throw new BadSyntax();
  return right ? { k: 'eq', left, right } : left;
}

/** "x + y = 5, x - y = 1" is two equations. */
export const parseAll = (text: string): Expr[] => text.split(/[,;\n]|\band\b|\bra\b/).map((t) => t.trim()).filter(Boolean).map(parse);
