import { plainDigits, type AlgebraOp } from '@badda/core';

export interface Asked { op: AlgebraOp; text: string; from?: string; to?: string; at?: string; [slot: string]: string | undefined }

const OPS: [AlgebraOp, RegExp][] = [
  ['derive', /\b(derivatives?|derive|differentiat(e|ion)|diff|derivative)\b|d\s*\/\s*d[a-z]\b|अवकलन|अवकलज|डेरिभेटिभ/g],
  ['integrate', /\b(integrat(e|ion)|integrals?|antiderivative)\b|∫|समाकलन|इन्टिग्रल|इन्टिग्रेट/g],
  ['limit', /\blim(it)?s?\b|लिमिट/g],
  ['factor', /\bfactor(s|i[sz]e|i[sz]ation)?\b|\bkhandikaran\b|खण्डीकरण|गुणनखण्ड/g],
  ['expand', /\bexpand\b|\bvistar\b|विस्तार/g],
  ['simplify', /\bsimplify\b|\bsaral\b|सरल/g],
  ['solve', /\bsolve\b|\bhal\b|\bequations?\b|\bsamikaran\b|हल|समीकरण/g],
];
const FILLERS = /(?<![\p{L}\p{M}])(oi+|badda|yo|yesko|yeslai|ko|lai|ma|gara|gar|garde|gardeu|garnus|garnuhos|garidinuhos|gardinuhos|nikala|nikal|nikaldeu|nikalnuhos|kati|ho|huncha|hunchha|ta|na|yaar|please|hajur|of|the|find|what|is|as|when|definite|with steps|को|लाई|मा|गर|गर्नुहोस्|गरिदिनुहोस्|निकाल|निकाल्नुहोस्|कति|हो|यो|हजुर)(?![\p{L}\p{M}])/gu;
const FUNCTIONS = /arcsin|arccos|arctan|asin|acos|atan|sinh|cosh|tanh|cosec|sin|cos|tan|cot|sec|csc|ln|log|exp|sqrt|cbrt|abs|infinity|inf|pi/g;

/**
 * Finds the formula in "x^2 sin x ko derivative nikala" and what to do with it.
 * Null unless everything that is left over can be part of a formula.
 */
export function readAsked(raw: string): Asked | null {
  let text = plainDigits(raw.normalize('NFC').toLowerCase()).replace(/[−–—]/g, '-').replace(/→|⟶/g, '->');
  const op = OPS.find(([, words]) => text.search(words) >= 0);
  for (const [, words] of OPS) text = text.replace(words, ' ');
  text = text.replace(/\b(with respect to|w\.?r\.?t\.?)\s+[a-z]\b/g, ' ');
  const asked: Partial<Asked> = {};

  if (op?.[0] === 'limit') {
    const goal = /\b([a-z])\s*(?:->|tends to|approaches|goes to)\s*(\S+)/.exec(text);
    if (!goal) return null;
    asked.at = goal[2];
    text = text.replace(goal[0], ' ');
  }
  if (op?.[0] === 'integrate') {
    const range = /(?:\bfrom\s+)?(\S+)\s+to\s+(\S+)/.exec(text) ?? /(\S+)\s+(?:dekhi|देखि)\s+(\S+)\s+(?:samma|सम्म)/.exec(text);
    if (range) {
      [, asked.from, asked.to] = range;
      text = text.replace(range[0], ' ');
    }
    text = text.replace(/\s*\bd[a-z]\s*$/, ' ').replace(/\bd[a-z]\b/, ' ');
  }
  text = text.replace(FILLERS, ' ').replace(/\s+/g, ' ').replace(/[?.]\s*$/, '').trim();
  if (!text || /[^a-zθ\d\s+\-*/^()=,|.×·÷√π∞⁰¹²³⁴⁵⁶⁷⁸⁹]/.test(text)) return null;

  // Names of functions aside, a formula has only single letters, or two together as in "ax".
  const letters = text.replace(FUNCTIONS, ' ').match(/[a-z]+/g) ?? [];
  if (letters.some((w) => w.length > 2 && !/^[xyz]+$/.test(w))) return null;
  // "5 x 4" is a sum, so an x between two numbers does not count.
  const unknown = /[a-z]/.test(text.replace(FUNCTIONS, ' ').replace(/(?<=\d)\s*x\s*(?=\d)/g, ' '));
  if (op) return unknown || op[0] === 'simplify' || op[0] === 'integrate' || op[0] === 'derive' ? { op: op[0], text, ...asked } : null;

  if (!/[xyz]/.test(text.replace(/(?<=\d)\s*x\s*(?=\d)/g, ' ').replace(FUNCTIONS, ' '))) return null;
  if (/\S\s*=\s*[^\s=]/.test(text)) return { op: 'solve', text };
  return /[+\-^/()²³√]/.test(text) ? { op: 'simplify', text } : null;
}
