/** Devanagari digits to 0-9. */
export const plainDigits = (text: string) => text.replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x0966));

/** "-1234567.5" becomes "-12,34,567.5", grouped the Nepali way. */
export function groupDigits(decimal: string): string {
  const [, sign, whole, rest] = /^(-?)(\d+)(.*)$/.exec(decimal) ?? [];
  if (whole === undefined) return decimal;
  return sign + whole.replace(/(\d)(?=(\d\d)+\d$)/g, '$1,') + rest;
}

/* ---------- Numbers in words ---------- */

const list = (from: number, words: string, step = 1) => words.split(' ').map((w, i) => [w, from + i * step] as const);
const COUNT = new Map<string, number>([
  ...list(1, 'एक दुई तीन चार पाँच छ सात आठ नौ दश एघार बाह्र तेह्र चौध पन्ध्र सोह्र सत्र अठार उन्नाइस बीस'),
  ...list(21, 'एक्काइस बाइस तेइस चौबीस पच्चीस छब्बीस सत्ताइस अट्ठाइस उनन्तीस तीस'),
  ...list(31, 'एकतीस बत्तीस तेत्तीस चौँतीस पैँतीस छत्तीस सैँतीस अठतीस उनन्चालीस चालीस'),
  ...list(41, 'एकचालीस बयालीस त्रिचालीस चवालीस पैँतालीस छयालीस सतचालीस अठचालीस उनन्चास पचास'),
  ...list(51, 'एकाउन्न बाउन्न त्रिपन्न चवन्न पचपन्न छपन्न सन्ताउन्न अन्ठाउन्न उनन्साठी साठी'),
  ...list(61, 'एकसट्ठी बयसट्ठी त्रिसट्ठी चौंसट्ठी पैंसट्ठी छयसट्ठी सतसट्ठी अठसट्ठी उनन्सत्तरी सत्तरी'),
  ...list(71, 'एकहत्तर बहत्तर त्रिहत्तर चौहत्तर पचहत्तर छयहत्तर सतहत्तर अठहत्तर उनासी असी'),
  ...list(81, 'एकासी बयासी त्रियासी चौरासी पचासी छयासी सतासी अठासी उनान्नब्बे नब्बे'),
  ...list(91, 'एकान्नब्बे बयान्नब्बे त्रियान्नब्बे चौरान्नब्बे पन्चान्नब्बे छयान्नब्बे सन्तान्नब्बे अन्ठान्नब्बे उनान्सय'),
  ...list(1, 'one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'),
  ...list(20, 'twenty thirty forty fifty sixty seventy eighty ninety', 10),
  ...list(1, 'ek dui tin char panch'),
  ['teen', 3], ['paanch', 5], ['saat', 7], ['aath', 8], ['nau', 9], ['das', 10], ['bis', 20], ['pachis', 25], ['tis', 30], ['chalis', 40], ['pachas', 50], ['दस', 10], ['बिस', 20], ['पच्चिस', 25], ['तिस', 30],
  ['आधा', 0.5], ['adha', 0.5], ['aadha', 0.5], ['डेढ', 1.5], ['dedh', 1.5], ['अढाई', 2.5], ['adhai', 2.5],
]);
const SCALE = new Map<string, number>([
  ['सय', 100], ['saya', 100], ['hundred', 100], ['हजार', 1000], ['hajar', 1000], ['hazar', 1000], ['thousand', 1000],
  ['लाख', 1e5], ['lakh', 1e5], ['lac', 1e5], ['laakh', 1e5], ['million', 1e6], ['करोड', 1e7], ['crore', 1e7], ['karod', 1e7], ['karor', 1e7], ['अर्ब', 1e9], ['arab', 1e9], ['arba', 1e9],
]);
/** "साढे तीन" is 3.5, "सवा दुई" is 2.25, "पौने तीन" is 2.75. */
const PART = new Map<string, number>([['साढे', 0.5], ['साढ़े', 0.5], ['sadhe', 0.5], ['saadhe', 0.5], ['सवा', 0.25], ['sawa', 0.25], ['पौने', -0.25], ['paune', -0.25]]);

/** One group such as "पाँच", "साढे तीन", "twenty five" or "दुई सय पच्चीस". */
function readGroup(words: string[], from: number): { value: number; next: number; spoken: boolean } | null {
  /** "छ" is six, but at the end of a sentence it is "is". */
  const counted = (at: number) => (words[at] === 'छ' && at === words.length - 1 ? undefined : COUNT.get(words[at] ?? ''));
  let next = from, spoken = true, value: number;
  const part = PART.get(words[next] ?? '');
  if (part !== undefined) next++;
  const word = words[next] ?? '';
  if (/^\d+(\.\d+)?$/.test(word)) [value, spoken] = [Number(word), part !== undefined];
  else if (counted(next) !== undefined) value = counted(next)!;
  else if (part === undefined && /^(सय|saya|हजार|लाख|करोड)$/.test(word)) return { value: 1, next, spoken };
  else return null;
  next++;
  const ones = counted(next);
  if (/^[a-z]/.test(word) && value >= 20 && value % 10 === 0 && ones !== undefined && ones >= 1 && ones < 10) [value, next] = [value + ones, next + 1];
  return { value: value + (part ?? 0), next, spoken };
}

/**
 * Joins numbers said in words: "पाँच सय" to "500", "एक लाख बीस हजार" to "120000", "twenty five" to "25".
 * Other words, and digits that stand alone, stay as they are.
 */
export function joinNumbers(words: string[]): string[] {
  const out: string[] = [];
  for (let i = 0; i < words.length;) {
    let at = i, total = 0, last = Infinity, spoken = false;
    for (let group = readGroup(words, at); group; group = readGroup(words, at)) {
      let { value, next } = group;
      let scale = SCALE.get(words[next] ?? '') ?? 1;
      if (scale === 100) {
        const rest = readGroup(words, next + 1);
        value *= 100;
        next++;
        if (rest?.spoken && rest.value < 100 && !SCALE.has(words[next]!)) [value, next] = [value + rest.value, rest.next];
        scale = SCALE.get(words[next] ?? '') ?? 1;
        spoken = true;
      }
      // Digits side by side, or "दुई तीन", are two numbers. "एक लाख बीस हजार" is one.
      if (scale >= last || (at > i && !group.spoken && scale === 1 && !spoken)) break;
      total += value * scale;
      spoken ||= group.spoken || scale > 1;
      last = scale;
      at = scale > 1 ? next + 1 : next;
      if (scale === 1) break;
    }
    if (at === i) out.push(words[i++]!);
    else {
      out.push(spoken ? String(Math.round(total * 1000) / 1000) : words[i]!);
      i = at;
    }
  }
  return out;
}

/** The same inside a sentence: "पाँच लाखको दुई प्रतिशत" to "500000 को 2 प्रतिशत". Left alone when no number is in words. */
export function numbersFromWords(text: string): string {
  const words = text.replace(/([ऀ-ॿ]+?)(को|मा|बाट|लाई)(?![ऀ-ॿ])/g, (whole, stem: string, end: string) => (COUNT.has(stem) || SCALE.has(stem) ? `${stem} ${end}` : whole))
    .split(/\s+/);
  return words.some((w) => COUNT.has(w) || PART.has(w)) ? joinNumbers(words).join(' ') : text;
}
