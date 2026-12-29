import { numbersFromWords, plainDigits } from '@badda/core';

const SCALES: [RegExp, number][] = [
  [/^(saya|hundred|सय)$/, 100], [/^(hajar|hazar|thousand|हजार)$/, 1000], [/^(lakh|lac|laakh|लाख)$/, 100_000],
  [/^(million)$/, 1_000_000], [/^(crore|karod|karor|करोड)$/, 10_000_000], [/^(arab|arba|अर्ब)$/, 1_000_000_000],
];
const WORDS: [RegExp, string][] = [
  [/^(jod|jodnu|plus|thap|जोड|थप)$/, '+'], [/^(ghatau|ghata|minus|घटाउ)$/, '-'],
  [/^(guna|gunaa|times|x|गुणा)$/, '*'], [/^(bhag|bhaag|भाग)$/, '/'],
  [/^(percent|pratishat|pratisat|प्रतिशत)$/, '%'], [/^(root|sqrt|vargamul|वर्गमूल)$/, 'sqrt'],
];
const VAT = /(?<![\p{L}\p{M}])(vat|bhyat|भ्याट)(?![\p{L}\p{M}])/gu;
const SKIP = /^(oi|badda|kati|ho|hunchha|huncha|hunxa|bhaneko|what|is|equals|calculate|hisab|gara|gar|garde|ta|na|yaar|please|hajur|को|कति|हो|हुन्छ|हिसाब|गर|गरिदेऊ|गरिदेउ|लाई|ओइ|बड्डा)$/;

/**
 * Turns "1 lakh 20 hajar ko 13%" into "120000 * 13%".
 * Null when any word is not about sums, or with `needsOperator` when there is nothing to work out.
 */
export function toExpression(raw: string, needsOperator = false): string | null {
  const text = numbersFromWords(plainDigits(raw.normalize('NFC').toLowerCase()))
    .replace(/(\d),(?=\d)/g, '$1')
    // VAT in Nepal is 13%. When the rate is said, the word adds nothing.
    .replace(VAT, (_, __, _at: number, all: string) => (/%|percent|prati[sh]+at|प्रतिशत/.test(all) ? ' ' : ' 13 % '))
    .replace(/divided by/g, '/').replace(/multiplied by/g, '*').replace(/square root( of)?|√/g, 'sqrt')
    .replace(/[×✕]/g, '*').replace(/÷/g, '/').replace(/[−–]/g, '-').replace(/\*\*/g, '^');
  const words = text.match(/\d+(?:\.\d+)?|\.\d+|[\p{L}\p{M}]+|\S/gu) ?? [];
  const out: string[] = [];
  let operators = 0;

  for (let i = 0; i < words.length; i++) {
    const word = words[i]!;
    if (/^[\d.]+$/.test(word)) {
      // Collect "1 lakh 20 hajar 500" as one number.
      const parts: string[] = [];
      let j = i, last = Infinity;
      while (/^[\d.]+$/.test(words[j] ?? '')) {
        const scale = SCALES.find(([name]) => name.test(words[j + 1] ?? ''))?.[1] ?? 1;
        if (scale >= last) break;
        parts.push(scale === 1 ? words[j]! : `${words[j]}*${scale}`);
        last = scale;
        j += scale === 1 ? 1 : 2;
        if (scale === 1) break;
      }
      i = j - 1;
      const scaled = parts.length > 1 || parts[0]!.includes('*');
      out.push(scaled ? total(parts) : parts[0]!);
      if (scaled) operators++;
      continue;
    }
    if (/^[-+*/^()%!]$/.test(word)) {
      out.push(word);
      if (!/[()]/.test(word)) operators++;
      continue;
    }
    // "1200 ko 13%", "13% of 1200"
    if (/^(ko|of|को)$/.test(word) && out.length && /^[\d.(]/.test(words[i + 1] ?? '')) {
      out.push('*');
      operators++;
      continue;
    }
    // "1200 ma 13% jod": the operator comes last in Nepali.
    if (/^(ma|bata|मा|बाट)$/.test(word)) {
      const end = words.findIndex((w, k) => k > i && WORDS.some(([name, op]) => (op === '+' || op === '-') && name.test(w)));
      if (end > 0) {
        out.push(WORDS.find(([name]) => name.test(words[end]!))![1]);
        words.splice(end, 1);
        operators++;
        continue;
      }
    }
    const known = WORDS.find(([name]) => name.test(word));
    if (known) {
      out.push(known[1]);
      operators++;
    } else if (word !== '=' && word !== '?' && !SKIP.test(word)) return null;
  }
  if (!out.some((w) => /\d/.test(w)) || (needsOperator && !operators)) return null;
  return out.join(' ').replace(/ (?=[%!)])|(?<=\() /g, '');
}

/** One plain number when it can be written exactly, otherwise the sum itself. */
function total(parts: string[]): string {
  const millionths = parts.map((p) => p.split('*').reduce((n, k) => n * Number(k), 1) * 1e6);
  const sum = millionths.reduce((a, b) => a + Math.round(b), 0);
  const exact = Number.isSafeInteger(sum) && millionths.every((m) => Math.abs(m - Math.round(m)) < 1e-3);
  return exact && sum % 1e6 === 0 ? String(sum / 1e6) : `(${parts.join('+')})`;
}
