import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { TypedPart } from '@badda/core';
import { createTransliterator } from '../packages/engines/src/translit/engine';
import { readTyping } from '../tools/typing/read';

const file = (name: string) => readFileSync(`packages/engines/data/nepali/${name}`, 'utf8');
const nepali = createTransliterator(file('words.txt'), file('chat.txt'));
const first = (text: string) => nepali.text(text).map((p: TypedPart) => (typeof p === 'string' ? p : p.choices[0])).join('');

describe('romanized to Nepali', () => {
  it.each([
    ['mero ghar kathmandu ma chha.', 'मेरो घर काठमाडौं मा छ।'], ['ma bholi pokhara janchu', 'म भोलि पोखरा जान्छु'],
    ['malai pani deu', 'मलाई पानी देउ'], ['ma pani janchu', 'म पनि जान्छु'],
    ['nepal ko sambidhan', 'नेपाल को संविधान'], ['bidyarthiharuko', 'विद्यार्थीहरूको'], ['2 baje', '२ बजे'],
    ['photo pathau.', 'फोटो पठाउ।'], ['PDF', 'PDF'], ['ram@x.com', 'ram@x.com'], ['badda.org', 'badda.org'], ['A4 size', 'A4 साइज'], ['', ''],
  ])('%s', (typed, written) => expect(first(typed)).toBe(written));
  it('offers other spellings, and the word as typed', () => {
    const [part] = nepali.text('kaka') as { choices: string[] }[];
    expect(part!.choices).toContain('काका');
    expect(part!.choices.at(-1)).toBe('kaka');
  });
  it('has something for a name nobody listed, and copes with nonsense', () => {
    expect(nepali.word('zorbinko')[0]).toMatch(/को$/);
    for (const word of ['xqzt', 'aaaaaaaaaaaa', 'hhhhhh', 'y', 'q', 'kkkkkkkkhhhhhh', 'a'.repeat(60), 'shchtkhbhdh'.repeat(4)]) expect(nepali.word(word).length, word).toBeGreaterThan(0);
  });
  it('is quick enough to run at every key press', () => {
    const text = 'yo ek lamo sandesh ho jasma dherai shabda haru chhan ra pratyek akshar thichda pheri padhinchha '.repeat(10);
    nepali.text(text);
    const start = performance.now();
    for (let i = 0; i < 20; i++) nepali.text(text);
    expect((performance.now() - start) / 20).toBeLessThan(30);
  });
});

describe('text inside a request', () => {
  it.each([
    ['mero naam ram ho lai nepali ma lekha', 'mero naam ram ho'], ['type "ma ghar janchu" in nepali', 'ma ghar janchu'], ['nepali ma lekha: kasto chha', 'kasto chha'],
    ['yo lai nepali ma lekha', undefined], ['nepali typing', undefined],
  ])('%s', (raw, text) => expect(readTyping(raw).text).toBe(text));
});
