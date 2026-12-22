import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { EngineHost } from '@badda/core';
import { adapters, engineConfig } from '@badda/engines';
import { direction } from '../tools/preeti/view';
import { phone } from './helpers';

const host = new EngineHost(adapters, engineConfig, phone);
const change = async (text: string, to = direction(text)) => (await host.run('legacy-font', { text, to })).value;

describe('Preeti and Unicode', () => {
  it.each([
    ['g]kfn ;/sf/, lzIff dGqfno .', 'नेपाल सरकार, शिक्षा मन्त्रालय ।'], ['@)*# ;fnsf] sfo{qmd', '२०८३ सालको कार्यक्रम'],
    ['cg\'udg k|ltj]bg', 'अनुगमन प्रतिवेदन'], ['8f‘', 'डॉ'],
  ])('%s', async (preeti, unicode) => {
    expect(await change(preeti)).toBe(unicode);
    expect(await change(await change(unicode), 'unicode')).toBe(unicode);
  });
  it('brings nearly every Nepali word back unchanged', async () => {
    const words: string[] = [];
    let before = '';
    for (const line of readFileSync('packages/engines/data/nepali/words.txt', 'utf8').split('\n').filter(Boolean)) {
      before = before.slice(0, line.charCodeAt(0) - 48) + line.slice(1, line.indexOf('\t'));
      words.push(before);
    }
    const back = (await change(await change(words.join('\n')), 'unicode')).split('\n');
    const bare = (word: string) => word.replace(/[\u200c\u200d]/g, '').normalize('NFC');
    expect(words.filter((word, i) => bare(word) !== bare(back[i] ?? '')).length).toBeLessThan(200);
  });
});
