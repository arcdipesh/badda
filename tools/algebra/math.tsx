import type { ComponentChildren } from 'preact';
import { asFraction, mathText, startsWithMinus, withoutMinus, type MathNode } from '@badda/core';

const still = 'false' as unknown as boolean;
const LETTERS: Record<string, string> = { pi: 'π', inf: '∞' };
const NAMES: Record<string, string> = { asin: 'sin', acos: 'cos', atan: 'tan', csc: 'cosec' };
const Row = ({ children }: { children: ComponentChildren }) => <mrow>{children}</mrow>;
/** Does it stand taller than a line? Then its brackets must stretch. */
const tall = (e: MathNode): boolean => {
  switch (e.k) {
    case 'num': return e.d !== 1n;
    case 'sym': return false;
    case 'sum': return e.of.some(tall);
    case 'prod': return asFraction(e).low !== null || e.of.some(tall);
    case 'pow': return asFraction(e).low !== null || tall(e.base);
    case 'fn': return tall(e.arg);
    default: return true;
  }
};
function Between({ open, close, e }: { open: string; close: string; e: MathNode }) {
  // Preact drops an attribute that is false, so it has to be the word.
  const stretchy = (tall(e) ? 'true' : 'false') as unknown as boolean;
  return <mrow><mo stretchy={stretchy} lspace="0" rspace="0">{open}</mo><Part e={e} /><mo stretchy={stretchy} lspace="0" rspace="0">{close}</mo></mrow>;
}
const In = ({ e }: { e: MathNode }) => <Between open="(" close=")" e={e} />;

/** sin 2x needs no brackets, sin (x + 1) does. */
const plain = (e: MathNode): boolean => e.k === 'sym' || (e.k === 'num' && e.d === 1n && e.n >= 0n) || (e.k === 'pow' && (asFraction(e).low !== null || isRoot(e) || (e.base.k === 'sym' && plain(e.exp)))) || (e.k === 'fn' && e.name === 'abs') || (e.k === 'prod' && !asFraction(e).minus && (asFraction(e).low !== null || e.of.every((o) => o.k === 'num' || o.k === 'sym' || (plain(o) && o.k !== 'fn'))));
const isRoot = (e: MathNode) => e.k === 'pow' && e.exp.k === 'num' && e.exp.n === 1n && e.exp.d > 1n && e.exp.d < 6n;

function Name({ name, raised }: { name: string; raised?: MathNode }) {
  const word = <mi mathvariant="normal">{NAMES[name] ?? name}</mi>;
  if (name[0] === 'a') return raised ? <msup><mrow><mo>(</mo><msup>{word}<mn>−1</mn></msup><mo>)</mo></mrow><Part e={raised} /></msup> : <msup>{word}<mn>−1</mn></msup>;
  return raised ? <msup>{word}<Part e={raised} /></msup> : word;
}
function Call({ e, raised }: { e: Extract<MathNode, { k: 'fn' }>; raised?: MathNode }) {
  if (e.name === 'abs') return <Between open="|" close="|" e={e.arg} />;
  const bare = plain(e.arg);
  return <Row><Name name={e.name} raised={raised} />{bare && <mspace width="0.2em" />}{bare ? <Part e={e.arg} /> : <In e={e.arg} />}</Row>;
}
const isNumber = (e: MathNode | undefined): boolean => !!e && (e.k === 'num' || (e.k === 'pow' && !isRoot(e) && isNumber(e.base)));

function Factors({ e }: { e: MathNode }) {
  if (e.k !== 'prod') return <Part e={e} />;
  return (
    <Row>
      {e.of.map((f, i) => (
        <>
          {i > 0 && (isNumber(f) ? <mo>·</mo> : (f.k === 'fn' || (f.k === 'pow' && f.base.k === 'fn') || e.of[i - 1]!.k === 'fn') ? <mspace width="0.2em" /> : null)}
          {f.k === 'sum' || startsWithMinus(f) ? <In e={f} /> : <Part e={f} />}
        </>
      ))}
    </Row>
  );
}

export function Part({ e }: { e: MathNode }): preact.JSX.Element {
  switch (e.k) {
    case 'num':
      // A decimal that came from measuring, not from algebra.
      if (e.d > 1_000_000n) return <mn>{String(Number((Number(e.n) / Number(e.d)).toPrecision(8))).replace('-', '−')}</mn>;
      if (e.n < 0n) return <Row><mo>−</mo><Part e={{ ...e, n: -e.n }} /></Row>;
      return e.d === 1n ? <mn>{String(e.n)}</mn> : <mfrac><mn>{String(e.n)}</mn><mn>{String(e.d)}</mn></mfrac>;
    case 'sym': return <mi>{LETTERS[e.name] ?? e.name}</mi>;
    case 'sum':
      return (
        <Row>
          {e.of.map((o, i) => {
            const minus = startsWithMinus(o), pm = o.k === 'fn' && o.name === '±';
            return <>{minus ? <mo>−</mo> : pm ? <mo>±</mo> : i > 0 ? <mo>+</mo> : null}<Part e={minus ? withoutMinus(o) : pm ? o.arg : o} /></>;
          })}
        </Row>
      );
    case 'pow':
      if (isRoot(e) && e.exp.k === 'num') return e.exp.d === 2n ? <msqrt><Part e={e.base} /></msqrt> : <mroot><Part e={e.base} /><mn>{String(e.exp.d)}</mn></mroot>;
      if (!asFraction(e).low) {
        if (e.base.k === 'fn' && e.base.name !== 'abs' && e.exp.k === 'num') return <Call e={e.base} raised={e.exp} />;
        const alone = e.base.k === 'sym' || (e.base.k === 'num' && e.base.d === 1n && e.base.n >= 0n) || (e.base.k === 'fn' && e.base.name === 'abs');
        return <msup>{alone ? <Part e={e.base} /> : <In e={e.base} />}<Part e={e.exp} /></msup>;
      }
    // falls through
    case 'prod': {
      const { minus, top, low } = asFraction(e);
      const body = low ? <mfrac><Factors e={top} /><Factors e={low} /></mfrac> : <Factors e={top} />;
      return minus ? <Row><mo>−</mo>{top.k === 'sum' && !low ? <In e={top} /> : body}</Row> : body;
    }
    case 'fn': return <Call e={e} />;
    case 'eq': return <Row><Part e={e.left} /><mo>=</mo><Part e={e.right} /></Row>;
    case 'diff':
      if (e.of.k === 'sym') return <mfrac><Row><mi>d</mi><mi>{e.of.name}</mi></Row><Row><mi>d</mi><mi>{e.by}</mi></Row></mfrac>;
      return <Row><mfrac><mi>d</mi><Row><mi>d</mi><mi>{e.by}</mi></Row></mfrac><In e={e.of} /></Row>;
    case 'int':
      return (
        <Row>
          {e.from && e.to ? <msubsup><mo largeop stretchy={still}>∫</mo><Part e={e.from} /><Part e={e.to} /></msubsup> : <mo largeop stretchy={still}>∫</mo>}
          {e.of.k === 'sum' ? <In e={e.of} /> : <Part e={e.of} />}<mspace width="0.2em" /><mi>d</mi><mi>{e.by}</mi>
        </Row>
      );
    case 'lim':
      return <Row><munder><mo>lim</mo><Row><mi>{e.by}</mi><mo>→</mo><Part e={e.to} /></Row></munder><mspace width="0.2em" />{e.of.k === 'sum' ? <In e={e.of} /> : <Part e={e.of} />}</Row>;
    case 'between':
      return <msubsup><mrow><mo>[</mo><Part e={e.of} /><mo>]</mo></mrow><Part e={e.from} /><Part e={e.to} /></msubsup>;
  }
}

/** Cuts a formula at = and at + and −, so that a narrow screen can break the line there. */
function pieces(e: MathNode, sign = ''): { sign: string; e: MathNode }[] {
  if (e.k === 'eq') return [...pieces(e.left, sign), ...pieces(e.right, '=')];
  if (e.k !== 'sum' || e.of.some((o) => o.k === 'fn' && o.name === '±')) return [{ sign, e }];
  return e.of.map((o, i) => (i === 0 ? { sign, e: o } : startsWithMinus(o) ? { sign: '−', e: withoutMinus(o) } : { sign: '+', e: o }));
}

/** A formula, drawn by the browser. A piece too long for the screen scrolls sideways. */
export function Formula({ e }: { e: MathNode }) {
  // Several equations at once are kept as a sum of them.
  if (e.k === 'sum' && e.of.some((o) => o.k === 'eq')) return <span class="list">{e.of.map((o, i) => <Formula key={i} e={o} />)}</span>;
  return (
    <span class="math" data-math={mathText(e)}>
      {pieces(e).map((p, i) => (
        <math key={i} display="block"><Row>{p.sign && <><mo lspace="0" rspace="0">{p.sign}</mo><mspace width="0.25em" /></>}{p.sign && startsWithMinus(p.e) && p.sign !== '=' ? <In e={p.e} /> : <Part e={p.e} />}</Row></math>
      ))}
    </span>
  );
}
