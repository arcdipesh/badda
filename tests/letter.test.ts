import { describe, expect, it } from 'vitest';
import { KINDS, compose, plain } from '../tools/letter/letters';
import { DISTRICTS, districtIn, nepaliName } from '../tools/letter/names';
import { asksForWord, claimLetter, readLetter } from '../tools/letter/read';
import { toWord } from '../tools/letter/word';

/** 8 Poush 2083. */
const NOW = new Date(2026, 11, 23), read = (s: string) => readLetter(s, NOW), kind = (id: string) => KINDS.find((k) => k.id === id)!;

describe('what a sentence says about the letter', () => {
  it.each<[string, ReturnType<typeof read>]>([
    ['bholi dekhi 3 din ko bida ko nibedan lekhideu', { kind: 'leave', lang: undefined, filled: { days: '3', from: '2083/09/09' } }],
    ['bihe ko lagi panch din bida ko nibedan', { kind: 'leave', lang: undefined, filled: { days: '5', reason: 'परिवारमा विवाह परेकोले' } }],
    ['leave application in english, i am sick for 2 days from tomorrow', { kind: 'leave', lang: 'en', filled: { days: '2', from: '24 December 2026', reason: 'I am unwell' } }],
    ['एक हप्ताको बिदाको निवेदन', { kind: 'leave', lang: undefined, filled: { days: '7' } }],
    ['nagarikta harayo, pratilipi ko nibedan', { kind: 'citizenship-copy', lang: undefined, filled: { reason: 'हराएकोले' } }],
    ['nagarikta sifaris ko nibedan', { kind: 'citizenship', lang: undefined, filled: {} }],
    ['mero naam Ram Thapa ho, phone 9812345678', { kind: undefined, lang: undefined, filled: { name: 'Ram Thapa', phone: '9812345678' } }],
    ['Janata Bank ko statement ko nibedan', { kind: 'bank', lang: undefined, filled: {} }],
    ['english ma banau', { kind: undefined, lang: 'en', filled: {} }],
  ])('%s', (said, wanted) => expect(read(said)).toEqual(wanted));
  it('is not every sentence', () => {
    for (const s of ['aaja kati gate ho', 'photo compress gardeu', 'yo mahina ko bida', '3 din pachi kun gate']) expect(claimLetter(s)).toBe(0);
    for (const s of ['nibedan lekhideu', 'निवेदन लेख', 'cover letter lekhnu cha']) expect(claimLetter(s)).toBeGreaterThan(0.9);
  });
});

describe('the letters', () => {
  const full = Object.fromEntries(['name', 'phone', 'district', 'palika', 'ward', 'office', 'place', 'reason', 'from', 'days', 'since', 'purpose', 'other', 'relation', 'item', 'post', 'education', 'experience', 'year', 'level', 'subject', 'body', 'old'].map((f) => [f, `<${f}>`]));
  it('write a whole leave letter', () => {
    const l = compose(kind('leave'), { ...read('bholi dekhi 3 din ko bida, birami').filled, name: 'राम थापा', office: 'श्री जनता माध्यमिक विद्यालय', place: 'ललितपुर', palika: 'गोदावरी नगरपालिका', ward: '5', district: 'ललितपुर' }, 'ne', '2083/09/08');
    expect(l.body).toEqual(['उपर्युक्त विषयमा स्वास्थ्य ठीक नभएकोले मिति २०८३/०९/०९ देखि ३ दिन उपस्थित हुन नसक्ने व्यहोरा अनुरोध छ। उक्त अवधिको बिदा स्वीकृत गरिदिनुहुन विनम्र अनुरोध गर्दछु।']);
    expect(l.date).toBe('मिति: २०८३/०९/०८');
    expect(l.sign[3]).toBe('ठेगाना: गोदावरी नगरपालिका-५, ललितपुर');
    expect(l.sign[4]).toMatch(/^सम्पर्क नं\.: \.+$/);
  });
  it.each(KINDS.flatMap((k) => (['ne', 'en'] as const).map((lang) => [k.id, lang] as const)))('%s in %s uses everything it asks for, and nothing else', (id, lang) => {
    const k = kind(id), written = plain(compose(k, full, lang, 'today'), lang);
    for (const f of k.fields) expect(written, f).toContain(`<${f}>`);
    // A field that is used but never asked for would stay empty for ever.
    const used = [...written.matchAll(/<(\w+)>/g)].map((m) => m[1]!);
    expect(used.filter((f) => !k.fields.includes(f as never) && !['name', 'phone', 'district', 'palika', 'ward'].includes(f))).toEqual([]);
    expect(written).not.toMatch(/undefined|null|NaN/);
    if (lang === 'ne') expect(written.replace(/<\w+>|today/g, '')).not.toMatch(/[A-Za-z0-9]/);
    else expect(written).not.toMatch(/[\u0900-\u097f]/);
  });
  it('never asks for an account or citizenship number', () => {
    expect(plain(compose(kind('bank'), {}, 'en', ''), 'en')).toMatch(/account No\. \.{20,}/);
    expect(plain(compose(kind('citizenship-copy'), {}, 'en', ''), 'en')).toMatch(/No\. \.{20}/);
  });
  it('fits men and women', () => { for (const k of KINDS) expect(plain(compose(k, full, 'ne', ''), 'ne')).not.toMatch(/(गरेको|आएको|भएको|बसेको|पाएको)\s+छु|गरेकी/); });
});

describe('names in Nepali letters', () => {
  it('knows common names, and never guesses', () => {
    expect(nepaliName('Ram Thapa')).toBe('राम थापा');
    expect(nepaliName('  sita  GURUNG ')).toBe('सीता गुरुङ');
    expect(nepaliName('Rukum East')).toBe('रुकुम पूर्व');
    expect(nepaliName('Ram Zorblax')).toBeNull();
    expect(nepaliName('')).toBeNull();
  });
  it('has all 77 districts, each once and in Nepali letters', () => {
    expect(new Set(DISTRICTS.map((d) => d.en)).size).toBe(77);
    expect(new Set(DISTRICTS.map((d) => d.ne)).size).toBe(77);
    for (const d of DISTRICTS) { expect(d.ne).toMatch(/^[\u0900-\u097f ]+$/); expect(d.en).toMatch(/^[A-Z][a-z]+( [A-Z][a-z]+)?$/); expect(districtIn(d.en, 'ne')).toBe(d.ne); }
  });
});

describe('the Word file', () => {
  const text = (bytes: Uint8Array) => new TextDecoder().decode(bytes);
  it.each(KINDS.flatMap((k) => (['ne', 'en'] as const).map((lang) => [k.id, lang] as const)))('has every line of %s in %s', (id, lang) => {
    const l = compose(kind(id), {}, lang, '2083/09/14'), file = text(toWord(l, lang)), lines = [...file.matchAll(/<w:t [^>]*>([^<]*)<\/w:t>/g)].map((m) => m[1]!.replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n))));
    expect(lines).toEqual(plain(l, lang).split('\n').filter(Boolean));
  });
  it('is safe with signs that XML does not allow', () => {
    const file = text(toWord({ ...compose(kind('general'), {}, 'en', ''), body: ['A & B <w:p> "x" \u0007\ud83d\ude42 \ud83d'] }, 'en'));
    expect(file).toContain('A &#38; B &#60;w:p&#62; &#34;x&#34; \u{1f642} </w:t>');
  });
  it('is asked for in many ways', () => {
    for (const s of ['word ma banau', 'Word file deu', 'save as word', 'docx', 'ms word ma save gara', 'वर्ड फाइल बनाऊ', 'Word']) expect(asksForWord(s), s).toBe(true);
    for (const s of ['change the word please', 'pdf banau', 'mero naam Sword Rai ho', 'in word order', '5 din ko banau']) expect(asksForWord(s), s).toBe(false);
  });
});
