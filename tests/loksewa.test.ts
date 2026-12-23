import { describe, expect, it } from 'vitest';
import { PALIKAS, TODAY } from '../tools/address/places';
import { BANK, type Topic } from '../tools/loksewa/bank';
import { COMING, EXAMS, PLACES as LINKS, coming, daysTo } from '../tools/loksewa/exams';
import { KINDS, comma, paper, question, random } from '../tools/loksewa/make';
import { HEAD, PROVINCES } from '../tools/loksewa/places';
import { answerOf, claimLoksewa, readLoksewa, wantsNext } from '../tools/loksewa/read';

describe('reading what is asked', () => {
  it.each([
    ['kharidar ko syllabus', { do: 'exam', exam: 'kharidar' }], ['nayab subba ko form kahile samma', { do: 'exam', exam: 'nasu', dates: true }], ['lok sewa ko form kahile khulcha', { do: 'home', dates: true }], ['nasu ko pass marks kati', { do: 'exam', exam: 'nasu' }], ['शाखा अधिकृतको पाठ्यक्रम', { do: 'exam', exam: 'officer' }],
    ['samvidhan ko prashna sodha', { do: 'practice', topic: 'constitution' }], ['lok sewa ko tayari garna man chha', { do: 'practice' }], ['iq question sodha', { do: 'practice', topic: 'reasoning' }], ['lok sewa mock test', { do: 'full' }],
    ['लोक सेवा गणितको प्रश्न सोध', { do: 'practice', topic: 'maths' }], ['lok sewa', { do: 'home' }], ['lok sewa ma galti bhayeko prashna', { do: 'missed' }],
  ])('%s', (said, asked) => { expect(claimLoksewa(said)).toBeGreaterThan(0.85); expect(readLoksewa(said)).toEqual(asked); });
  it.each(['1200 ma 13% jod', 'question paper scan gara', 'research question', 'solve 2x + 3 = 7', 'nibedan lekhnu cha', 'aaja kati gate ho', 'k cha', 'photo resize', 'nepali calendar', 'subba dai ko photo'])('leaves to others: %s', (said) => expect(claimLoksewa(said)).toBe(0));
  it('takes an answer said in either script', () => {
    expect(['a', 'kha', 'ग', '4', '२', 'B.', 'answer c'].map(answerOf)).toEqual([0, 1, 2, 3, 1, 1, 2]);
    expect(['badda', '12', 'k cha', ''].map(answerOf)).toEqual([null, null, null, null]);
    expect(['next', 'arko prashna', 'अर्को', 'next week'].map(wantsNext)).toEqual([true, true, true, false]);
  });
});

describe('the questions', () => {
  const sound = (q: ReturnType<typeof question>) => {
    expect(q!.options, q!.id).toHaveLength(4);
    for (const lang of ['en', 'ne'] as const) {
      expect(new Set(q!.options.map((o) => o[lang])).size, `${q!.id} ${q!.options.map((o) => o[lang]).join(' | ')}`).toBe(4);
      expect(q!.ask[lang].length).toBeGreaterThan(8);
      expect(q!.why[lang].length).toBeGreaterThan(8);
      expect(JSON.stringify([q!.ask[lang], q!.options.map((o) => o[lang]), q!.why[lang]])).not.toMatch(/undefined|NaN|null|\d\.\d{3}/);
    }
    expect(q!.ask.ne, q!.id).toMatch(/[\u0900-\u097f]/);
    expect(q!.why.ne, q!.id).not.toMatch(/\d/);
  };
  it('are whole, in both languages', () => { expect(BANK.length).toBeGreaterThan(120); expect(new Set(BANK.map((q) => q.id)).size).toBe(BANK.length); BANK.forEach(sound); });
  it('of the Constitution name their article', () => { for (const q of BANK.filter((x) => x.topic === 'constitution')) expect(q.source!.en).toMatch(/^Constitution of Nepal/); });
  it('that Badda makes are whole, and come back the same', () => {
    for (const kind of KINDS) for (let seed = 1; seed <= 300; seed++) { const id = `${kind}:${seed}`, q = question(id); sound(q); expect(question(id)).toEqual(q); }
  });
  it('that Badda makes have the right answer', () => {
    const n = (text: string) => Number(text.replace(/[^\d.]/g, ''));
    for (let seed = 1; seed <= 200; seed++) {
      const read = (kind: string) => { const q = question(`${kind}:${seed}`)!; return { q, all: q.ask.en.replace(/,(?=\d)/g, '').match(/\d+(?:\.\d+)?/g)?.map(Number) ?? [], right: n(q.options[0]!.en) }; };
      let x = read('maths:interest'); expect(x.right).toBeCloseTo((x.all[0]! * x.all[1]! * x.all[2]!) / 100, 2);
      x = read('maths:compound'); expect(x.right).toBeCloseTo(x.all[0]! * (1 + x.all[2]! / 100) ** 2 - x.all[0]!, 1);
      x = read('maths:profit'); expect(Math.abs(x.all[1]! - x.all[0]!) / x.all[0]! * 100).toBeCloseTo(x.right, 6);
      x = read('maths:work'); expect(x.all[0]! * x.all[1]!).toBeCloseTo(x.all[2]! * x.right, 6);
      x = read('maths:ratio'); expect(x.right).toBeCloseTo((x.all[0]! * x.all[2]!) / (x.all[1]! + x.all[2]!), 6);
      x = read('reasoning:rank'); expect(x.right).toBe(x.all[0]! + x.all[1]! - 1);
      x = read('reasoning:walk'); expect(x.right).toBe(Math.hypot(x.all[0]!, x.all[1]!));
      x = read('reasoning:clock'); const [h, m] = x.all as [number, number], raw = Math.abs(((h % 12) * 60 + m) * 0.5 - m * 6); expect(x.right).toBe(Math.min(raw, 360 - raw));
      x = read('reasoning:weekday'); const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], from = days.findIndex((d) => x.q.ask.en.includes(`Today is ${d}`)); expect(x.q.options[0]!.en).toBe(days[(from + x.all[0]!) % 7]);
    }
  });
  it('make a paper with nothing twice, and a fair share of each part', () => {
    for (let seed = 1; seed < 60; seed++) {
      const all = paper(random(seed), 50), of = (t: Topic) => all.filter((q) => q.topic === t).length;
      expect(all).toHaveLength(50);
      expect(new Set(all.map((q) => q.ask.en + q.options[0]!.en)).size).toBe(50);
      expect([of('maths') + of('reasoning'), of('constitution')]).toEqual([20, 5]);
    }
    for (const t of ['constitution', 'nepal', 'history', 'world', 'office', 'science', 'maths', 'reasoning'] as Topic[]) { const ten = paper(random(7), 10, [t]); expect(ten.length, t).toBe(t === 'science' ? 9 : 10); expect(ten.every((q) => q.topic === t)).toBe(true); }
  });
  it('write large numbers the way Nepal does', () => expect([comma(125000), comma(999), comma(12345678), comma(1050.5)]).toEqual(['1,25,000', '999', '1,23,45,678', '1,050.5']));
});

describe('places and exams', () => {
  it('have every district in its province, as in the address tool', () => {
    const plain = (s: string) => s.replace(/\(.*(East|West)\)/, '$1').replace('chowk', 'chok');
    expect(PROVINCES.map((p) => p.districts.length)).toEqual([14, 8, 13, 11, 12, 10, 9]);
    PROVINCES.forEach((p, i) => expect(p.districts.map((d) => d.en).sort(), p.name.en).toEqual(TODAY.filter((t) => t[2] === i).map((t) => plain(t[0])).sort()));
    expect([PALIKAS.length, PALIKAS.reduce((n, p) => n + p.wards, 0)]).toEqual([753, 6743]);
    const known = new Set(PROVINCES.flatMap((p) => p.districts.map((d) => d.en)));
    for (const h of HEAD) { expect(known.has(h.district.en), h.district.en).toBe(true); expect(h.head.ne).toMatch(/^[\u0900-\u097f]+$/); }
  });
  it('drop a date when it has passed in Nepal', () => {
    expect(daysTo({ year: 2083, month: 9, day: 14 }, new Date('2026-12-23T03:00:00Z'))).toBe(6);
    // Still the last day at 11 at night in Nepal, over an hour later no more.
    expect(coming(new Date('2026-12-29T17:30:00Z'))).toHaveLength(4);
    expect(coming(new Date('2026-12-29T18:30:00Z'))).toHaveLength(3);
    expect(coming(new Date('2027-06-01T00:00:00Z'))).toEqual([]);
    for (const c of COMING) expect(EXAMS.some((e) => e.id === c.exam)).toBe(true);
  });
  it('say where they come from, and call only the government official', () => {
    for (const e of EXAMS) { expect(e.source.length).toBeGreaterThan(0); for (const s of e.source) expect(s.official).toBe(/\.gov\.np$/.test(new URL(s.url).hostname)); expect(e.first[0]!.pass).toBe(45); }
    for (const l of LINKS) expect(new URL(l.url).hostname).toMatch(/\.gov\.np$/);
  });
});
