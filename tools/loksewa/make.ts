/** Questions Badda works out himself. The same id always gives the same question, so that a missed one can come back. */
import type { Localized } from '@badda/core';
import { BANK, both, digits, type Question, type Topic } from './bank';
import { HEAD, PROVINCES } from './places';

export type Random = () => number;
export function random(seed: number): Random {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const between = (r: Random, a: number, b: number, step = 1) => a + step * Math.floor(r() * (Math.floor((b - a) / step) + 1));
const pick = <T,>(r: Random, list: readonly T[]) => list[Math.floor(r() * list.length)]!;
export function shuffle<T>(r: Random, list: readonly T[]): T[] {
  const all = [...list];
  for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [all[i], all[j]] = [all[j]!, all[i]!]; }
  return all;
}
/** 125000 becomes 1,25,000, as people in Nepal write it. */
export const comma = (n: number) => { const [whole, part] = String(Math.round(n * 100) / 100).split('.') as [string, string?]; return whole.replace(/(\d)(?=(\d\d)+\d$)/g, '$1,') + (part ? `.${part}` : ''); };
const say = (en: string, ne: string): Localized => ({ en, ne: digits(ne) });
type Made = Omit<Question, 'id' | 'topic'>;

/** The right number first, then three wrong ones: first those that come from usual slips, then near ones. */
function numbers(r: Random, right: number, slips: number[], unit: (n: string) => Localized = (n) => say(n, n), step = Math.max(1, Math.round(Math.abs(right) * 0.1))): Localized[] {
  const wrong: number[] = [], fits = (n: number) => Number.isFinite(n) && n > 0 && Math.round(n * 100) === n * 100 && n !== right && !wrong.includes(n);
  for (const n of slips) if (wrong.length < 3 && fits(n)) wrong.push(n);
  for (let k = 1; wrong.length < 3; k++) for (const n of shuffle(r, [right + k * step, right - k * step])) if (wrong.length < 3 && fits(n)) wrong.push(n);
  return [right, ...wrong].map((n) => unit(comma(n)));
}
const rupees = (n: string) => say(`Rs ${n}`, `रु. ${n}`), percent = (n: string) => say(`${n}%`, `${n}%`), days = (n: string) => say(`${n} days`, `${n} दिन`);

const MATHS: Record<string, (r: Random) => Made> = {
  percent(r) {
    const p = pick(r, [5, 12, 15, 18, 20, 25, 35, 40]), n = between(r, 200, 4000, 100), right = (n * p) / 100;
    return { ask: say(`What is ${p}% of ${comma(n)}?`, `${comma(n)} को ${p}% कति हुन्छ?`), options: numbers(r, right, [right * 10, n - right, right / 2]), why: say(`${comma(n)} × ${p} ÷ 100 = ${comma(right)}.`, `${comma(n)} × ${p} ÷ १०० = ${comma(right)}।`) };
  },
  profit(r) {
    const cost = between(r, 400, 4000, 200), p = pick(r, [5, 10, 15, 20, 25]), price = cost * (1 + p / 100), loss = r() < 0.4, sold = loss ? cost * (1 - p / 100) : price;
    return { ask: say(`Something bought for Rs ${comma(cost)} is sold for Rs ${comma(sold)}. What is the ${loss ? 'loss' : 'profit'} in percent?`, `रु. ${comma(cost)} मा किनेको सामान रु. ${comma(sold)} मा बेच्दा कति प्रतिशत ${loss ? 'नोक्सान' : 'नाफा'} हुन्छ?`), options: numbers(r, p, [Math.round((Math.abs(sold - cost) / sold) * 100), p * 2, p + 5], percent, 5), why: say(`The difference is Rs ${comma(Math.abs(sold - cost))}. ${comma(Math.abs(sold - cost))} ÷ ${comma(cost)} × 100 = ${p}%.`, `फरक रु. ${comma(Math.abs(sold - cost))} हो। ${comma(Math.abs(sold - cost))} ÷ ${comma(cost)} × १०० = ${p}%।`) };
  },
  interest(r) {
    const p = between(r, 2000, 50000, 1000), rate = between(r, 5, 14), years = between(r, 2, 5), right = (p * rate * years) / 100;
    return { ask: say(`What is the simple interest on Rs ${comma(p)} for ${years} years at ${rate}% a year?`, `रु. ${comma(p)} को वार्षिक ${rate}% का दरले ${years} वर्षको साधारण ब्याज कति हुन्छ?`), options: numbers(r, right, [p + right, right / years, (p * rate * (years + 1)) / 100], rupees), why: say(`${comma(p)} × ${years} × ${rate} ÷ 100 = Rs ${comma(right)}.`, `${comma(p)} × ${years} × ${rate} ÷ १०० = रु. ${comma(right)}।`) };
  },
  compound(r) {
    const p = between(r, 1, 20) * 10000, rate = pick(r, [5, 8, 10, 12, 20]), amount = (p * (100 + rate) ** 2) / 10000, right = amount - p, simple = (p * rate * 2) / 100;
    return { ask: say(`What is the compound interest on Rs ${comma(p)} for 2 years at ${rate}% a year?`, `रु. ${comma(p)} को वार्षिक ${rate}% का दरले २ वर्षको मिश्रित ब्याज कति हुन्छ?`), options: numbers(r, right, [simple, amount, right + simple / 10], rupees), why: say(`After 2 years it is ${comma(p)} × (1 + ${rate}/100)² = ${comma(amount)}. Less the first amount: Rs ${comma(right)}.`, `२ वर्षपछि ${comma(p)} × (१ + ${rate}/१००)² = ${comma(amount)} हुन्छ। सावाँ घटाउँदा रु. ${comma(right)}।`) };
  },
  average(r) {
    const mean = between(r, 20, 60), a = between(r, 1, 9), b = between(r, 1, 9), list = shuffle(r, [mean - a, mean + a, mean - b, mean + b, mean]), sum = mean * 5;
    return { ask: say(`What is the average of ${list.join(', ')}?`, `${list.join(', ')} को औसत कति हुन्छ?`), options: numbers(r, mean, [mean + 1, mean - 2, sum / 4], undefined, 2), why: say(`The sum is ${sum}. ${sum} ÷ 5 = ${mean}.`, `जम्मा ${sum} हुन्छ। ${sum} ÷ ५ = ${mean}।`) };
  },
  ratio(r) {
    const a = between(r, 2, 5), b = a + between(r, 1, 4), one = between(r, 3, 40) * 50, total = one * (a + b), right = one * b;
    return { ask: say(`Rs ${comma(total)} is shared between Ram and Sita in the ratio ${a}:${b}. How much does Sita get?`, `रु. ${comma(total)} राम र सीतालाई ${a}:${b} को अनुपातमा बाँड्दा सीताले कति पाउँछिन्?`), options: numbers(r, right, [one * a, total / 2, one * (b + 1)], rupees), why: say(`There are ${a + b} parts of Rs ${comma(one)} each. Sita gets ${b} of them: Rs ${comma(right)}.`, `जम्मा ${a + b} भाग, एक भाग रु. ${comma(one)}। सीताको ${b} भाग: रु. ${comma(right)}।`) };
  },
  work(r) {
    const right = between(r, 4, 15), people = pick(r, [6, 8, 9, 10, 12]), more = pick(r, [2, 3]) * people, first = right * (more / people);
    return { ask: say(`${people} people finish a job in ${first} days. In how many days do ${more} people finish it?`, `${people} जनाले ${first} दिनमा सक्ने काम ${more} जनाले कति दिनमा सक्छन्?`), options: numbers(r, right, [first * (more / people), first / 2, right + 2], days, 2), why: say(`The work is ${people} × ${first} = ${people * first} days of one person. ÷ ${more} = ${right} days.`, `काम ${people} × ${first} = ${people * first} जन-दिनको हो। ÷ ${more} = ${right} दिन।`) };
  },
  discount(r) {
    const price = between(r, 5, 60) * 100, off = pick(r, [5, 10, 15, 20, 25]), right = (price * (100 - off)) / 100;
    return { ask: say(`A price of Rs ${comma(price)} is cut by ${off}%. What is left to pay?`, `रु. ${comma(price)} मूल्यको सामानमा ${off}% छुट दिँदा कति तिर्नुपर्छ?`), options: numbers(r, right, [(price * off) / 100, price - off, (price * (100 + off)) / 100], rupees), why: say(`The cut is Rs ${comma((price * off) / 100)}. ${comma(price)} − ${comma((price * off) / 100)} = Rs ${comma(right)}.`, `छुट रु. ${comma((price * off) / 100)} हो। ${comma(price)} − ${comma((price * off) / 100)} = रु. ${comma(right)}।`) };
  },
  speed(r) {
    const speed = between(r, 30, 80, 5), hours = between(r, 2, 6), far = speed * hours;
    return { ask: say(`A bus goes ${far} km in ${hours} hours. How far does it go in ${hours + 2} hours at the same speed?`, `एउटा बस ${hours} घण्टामा ${far} कि.मि. जान्छ। त्यही गतिमा ${hours + 2} घण्टामा कति जान्छ?`), options: numbers(r, speed * (hours + 2), [far + 2, speed * (hours + 1), far * 2], (n) => say(`${n} km`, `${n} कि.मि.`), speed), why: say(`${far} ÷ ${hours} = ${speed} km in an hour. ${speed} × ${hours + 2} = ${speed * (hours + 2)} km.`, `${far} ÷ ${hours} = प्रतिघण्टा ${speed} कि.मि.। ${speed} × ${hours + 2} = ${speed * (hours + 2)} कि.मि.।`) };
  },
};

const DAYS = ['Sunday / आइतबार', 'Monday / सोमबार', 'Tuesday / मङ्गलबार', 'Wednesday / बुधबार', 'Thursday / बिहीबार', 'Friday / शुक्रबार', 'Saturday / शनिबार'].map(both);
const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', shift = (word: string, by: number) => [...word].map((c) => ABC[(ABC.indexOf(c) + by + 26) % 26]).join('');
const same = (text: string): Localized => ({ en: text, ne: text });
const SERIES_ASK = (list: number[]) => say(`What comes next: ${list.map(comma).join(', ')}, …?`, `अब के आउँछ: ${list.map(comma).join(', ')}, …?`);
const nth = (n: number) => `${n}${(n > 10 && n < 14 ? '' : ['', 'st', 'nd', 'rd'][n % 10]) || 'th'}`;
const REASONING: Record<string, (r: Random) => Made> = {
  steps(r) {
    const a = between(r, 2, 30), d = between(r, 3, 13), list = [0, 1, 2, 3, 4].map((i) => a + d * i), right = a + d * 5;
    return { ask: SERIES_ASK(list), options: numbers(r, right, [right + 1, right - 2, right + d], undefined, 2), why: say(`Each number is ${d} more than the one before.`, `हरेक सङ्ख्या अघिल्लोभन्दा ${d} ले बढी छ।`) };
  },
  times(r) {
    const a = between(r, 1, 5), k = pick(r, [2, 3]), list = [0, 1, 2, 3, 4].map((i) => a * k ** i), right = a * k ** 5;
    return { ask: SERIES_ASK(list), options: numbers(r, right, [list[4]! + list[3]!, right - a, right + k]), why: say(`Each number is ${k} times the one before.`, `हरेक सङ्ख्या अघिल्लोको ${k} गुणा छ।`) };
  },
  growing(r) {
    const a = between(r, 1, 12), d = between(r, 2, 5), list = [a];
    for (let i = 0; i < 5; i++) list.push(list[i]! + d + i);
    const right = list.pop()!, last = right - list[4]!;
    return { ask: SERIES_ASK(list), options: numbers(r, right, [right - 1, right + 2, list[4]! + last - 2], undefined, 3), why: say(`The steps grow by one each time: +${d}, +${d + 1}, +${d + 2}, … so the next is +${last}.`, `फरक हरेक पटक एकले बढ्छ: +${d}, +${d + 1}, +${d + 2}, … त्यसैले अब +${last}।`) };
  },
  squares(r) {
    const a = between(r, 2, 9), list = [0, 1, 2, 3, 4].map((i) => (a + i) ** 2), right = (a + 5) ** 2;
    return { ask: SERIES_ASK(list), options: numbers(r, right, [right - 1, (a + 6) ** 2, right + 2], undefined, 4), why: say(`They are the squares of ${a}, ${a + 1}, ${a + 2}, … so the next is ${a + 5} × ${a + 5}.`, `यी ${a}, ${a + 1}, ${a + 2}, … का वर्ग हुन्, त्यसैले अब ${a + 5} × ${a + 5}।`) };
  },
  code(r) {
    const [word, other] = shuffle(r, ['BOOK', 'DESK', 'LAMP', 'ROAD', 'TREE', 'FISH', 'MILK', 'GATE', 'HAND', 'RICE']) as [string, string], by = pick(r, [1, 2, 3, -1]), right = shift(other, by);
    const wrong = [shift(other, by + 1), shift(other, by - 1), [...right].reverse().join(''), shift(other, by + 2)].filter((w, i, all) => w !== right && w !== other && all.indexOf(w) === i).slice(0, 3);
    return { ask: say(`If ${word} is written ${shift(word, by)}, how is ${other} written?`, `${word} लाई ${shift(word, by)} लेखिन्छ भने ${other} लाई कसरी लेखिन्छ?`), options: [right, ...wrong].map(same), why: say(`Every letter moves ${Math.abs(by)} ${Math.abs(by) === 1 ? 'place' : 'places'} ${by > 0 ? 'forward' : 'back'} in the alphabet.`, `हरेक अक्षर वर्णमालामा ${Math.abs(by)} स्थान ${by > 0 ? 'अगाडि' : 'पछाडि'} सर्छ।`) };
  },
  weekday(r) {
    const today = between(r, 0, 6), n = between(r, 15, 100), right = (today + n) % 7;
    return { ask: { en: `Today is ${DAYS[today]!.en}. Which day is it after ${n} days?`, ne: `आज ${DAYS[today]!.ne} हो। ${digits(String(n))} दिनपछि कुन बार पर्छ?` }, options: [right, ...shuffle(r, [1, 2, 3, 4, 5, 6]).slice(0, 3).map((k) => (right + k) % 7)].map((d) => DAYS[d]!), why: say(`${n} days are ${Math.floor(n / 7)} full weeks and ${n % 7} ${n % 7 === 1 ? 'day' : 'days'}. Count ${n % 7} on from today.`, `${n} दिन भनेको ${Math.floor(n / 7)} हप्ता र ${n % 7} दिन हो। आजबाट ${n % 7} दिन गन।`) };
  },
  clock(r) {
    const h = between(r, 1, 12), m = pick(r, [0, 20, 30, 40]), raw = Math.abs(30 * (h % 12) - 5.5 * m), right = Math.min(raw, 360 - raw);
    if (!right || right === 180) return REASONING.clock!(r);
    return { ask: say(`What is the smaller angle between the hands of a clock at ${h}:${String(m).padStart(2, '0')}?`, `घडीमा ${h}:${String(m).padStart(2, '0')} बज्दा दुई सुईबीचको सानो कोण कति हुन्छ?`), options: numbers(r, right, [Math.abs(right - 15), right + 15, right + 10].filter((n) => n <= 180), (n) => say(`${n}°`, `${n}°`), 5), why: say(`The hour hand moves half a degree a minute, the long hand six. At this time they are ${right}° apart.`, `घण्टा सुई एक मिनेटमा आधा डिग्री र मिनेट सुई छ डिग्री चल्छ। यो समयमा फरक ${right}° हुन्छ।`) };
  },
  rank(r) {
    const top = between(r, 5, 18), low = between(r, 6, 25), right = top + low - 1;
    return { ask: say(`Asha is ${nth(top)} from the top and ${nth(low)} from the bottom of her class. How many students are in it?`, `आशा कक्षामा माथिबाट ${top} औँ र तलबाट ${low} औँ स्थानमा छिन्। कक्षामा कति जना विद्यार्थी छन्?`), options: numbers(r, right, [right + 1, right + 2, right - 1], undefined, 2), why: say(`${top} + ${low} counts Asha twice, so take away one: ${right}.`, `${top} + ${low} मा आशा दुई पटक गनिन्छिन्, त्यसैले एक घटाऊ: ${right}।`) };
  },
  walk(r) {
    const [a, b, c] = pick(r, [[3, 4, 5], [6, 8, 10], [5, 12, 13], [9, 12, 15], [8, 15, 17]] as const);
    return { ask: say(`Someone walks ${a} km north, then ${b} km east. How far is that from the start, in a straight line?`, `एक जना ${a} कि.मि. उत्तर गएर ${b} कि.मि. पूर्व गए। सुरुको ठाउँबाट सिधा दूरी कति हुन्छ?`), options: numbers(r, c, [a + b, b - a, c + 1], (n) => say(`${n} km`, `${n} कि.मि.`), 2), why: say(`The two legs make a right angle: ${a}² + ${b}² = ${c}².`, `दुई बाटोले समकोण बनाउँछन्: ${a}² + ${b}² = ${c}²।`) };
  },
  odd(r) {
    const primes = shuffle(r, [11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47]).slice(0, 3), n = pick(r, [21, 27, 33, 39, 49, 51, 57]), by = [3, 7].find((d) => n % d === 0)!;
    return { ask: say('Which one does not belong with the others?', 'कुन चाहिँ अरूसँग मिल्दैन?'), options: [n, ...primes].map((x) => say(String(x), String(x))), why: say(`${n} = ${by} × ${n / by}. The others are prime.`, `${n} = ${by} × ${n / by}। अरू सबै रूढ सङ्ख्या हुन्।`) };
  },
};

const districts = PROVINCES.flatMap((p) => p.districts.map((d) => ({ d, p })));
const OURS: Record<string, (r: Random) => Made> = {
  province(r) {
    const { d, p } = pick(r, districts);
    return { ask: { en: `In which province is ${d.en} district?`, ne: `${d.ne} जिल्ला कुन प्रदेशमा पर्छ?` }, options: [p, ...shuffle(r, PROVINCES.filter((x) => x !== p)).slice(0, 3)].map((x) => x.name), why: { en: `${d.en} is one of the ${p.districts.length} districts of ${p.name.en}.`, ne: `${d.ne} ${p.name.ne} प्रदेशका ${digits(String(p.districts.length))} जिल्लामध्ये एक हो।` } };
  },
  capital(r) {
    const p = pick(r, PROVINCES);
    return { ask: { en: `What is the capital of ${p.name.en} Province?`, ne: `${p.name.ne} प्रदेशको राजधानी कहाँ हो?` }, options: [p, ...shuffle(r, PROVINCES.filter((x) => x !== p)).slice(0, 3)].map((x) => x.capital), why: { en: `The provincial assembly of ${p.name.en} chose ${p.capital.en}.`, ne: `${p.name.ne} प्रदेश सभाले ${p.capital.ne} तोकेको हो।` } };
  },
  count(r) {
    const p = pick(r, PROVINCES), n = p.districts.length;
    return { ask: { en: `How many districts does ${p.name.en} Province have?`, ne: `${p.name.ne} प्रदेशमा कति वटा जिल्ला छन्?` }, options: numbers(r, n, [n + 1, n - 1, n + 2], undefined, 1), why: { en: PROVINCES.map((x) => `${x.name.en} ${x.districts.length}`).join(', ') + ': 77 in all.', ne: digits(PROVINCES.map((x) => `${x.name.ne} ${x.districts.length}`).join(', ') + ' गरी जम्मा 77।') } };
  },
  head(r) {
    const h = pick(r, HEAD);
    return { ask: { en: `What is the headquarters of ${h.district.en} district?`, ne: `${h.district.ne} जिल्लाको सदरमुकाम कहाँ हो?` }, options: [h, ...shuffle(r, HEAD.filter((x) => x !== h)).slice(0, 3)].map((x) => x.head), why: { en: `${h.head.en} is the headquarters of ${h.district.en}.`, ne: `${h.district.ne}को सदरमुकाम ${h.head.ne} हो।` } };
  },
};

const MAKERS: Partial<Record<Topic, Record<string, (r: Random) => Made>>> = { maths: MATHS, reasoning: REASONING, nepal: OURS };
export const KINDS = Object.entries(MAKERS).flatMap(([topic, makers]) => Object.keys(makers).map((kind) => `${topic}:${kind}`));
/** "maths:interest:512", or the id of a written question. */
export function question(id: string): Question | undefined {
  const [topic, kind, seed] = id.split(':'), make = MAKERS[topic as Topic]?.[kind!];
  if (!make) return BANK.find((q) => q.id === id);
  return { id, topic: topic as Topic, ...make(random(Number(seed))) };
}

const GENERAL: Topic[] = ['constitution', 'nepal', 'history', 'world', 'office', 'science'];
/** A set of questions with nothing asked twice. Half of the questions on Nepal are made, half are written. */
export function paper(r: Random, many: number, topics?: Topic[]): Question[] {
  // The first paper of Nayab Subba: thirty of general knowledge, twenty of ability.
  const share = topics ?? [...GENERAL, 'maths', 'reasoning', 'maths', 'reasoning'] as Topic[];
  const written = Object.fromEntries(GENERAL.map((t) => [t, shuffle(r, BANK.filter((q) => q.topic === t))])) as Partial<Record<Topic, Question[]>>;
  const kinds = Object.fromEntries(Object.entries(MAKERS).map(([t, m]) => [t, shuffle(r, Object.keys(m))])) as Partial<Record<Topic, string[]>>;
  const out: Question[] = [], asked = new Set<string>();
  // Every place in the paper is filled from its own part. A repeat is tried again.
  for (let i = 0; i < many; i++) for (let again = 0, before = out.length; out.length === before && again < 40; again++) {
    const topic = share[i % share.length]!, made = MAKERS[topic] && (topic !== 'nepal' || Math.floor(i / share.length + (topics ? i : 0)) % 2 === 0 || !written.nepal!.length), kind = made ? kinds[topic]!.shift()! : '';
    if (made) kinds[topic]!.push(kind);
    const q = made ? question(`${topic}:${kind}:${Math.floor(r() * 1e6)}`) : written[topic]?.pop();
    if (q && !asked.has(q.ask.en + q.options[0]!.en)) { asked.add(q.ask.en + q.options[0]!.en); out.push(q); }
  }
  return topics?.length === 1 ? out : shuffle(r, out);
}
