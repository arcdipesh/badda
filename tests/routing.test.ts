import { describe, expect, it } from 'vitest';
import { EngineHost, ToolRegistry, WITH_FILE, aboutFile, createCleaner, createRouter, joinNumbers, numbersFromWords, plainlyOther, type EngineConfig, type FileKind } from '@badda/core';
import { adapters, engineConfig } from '@badda/engines';
import lexicon from '../data/lexicon.json';
import heldOut from '../data/routing-tests.json';
import { loadManifests, phone } from './helpers';

const manifests = await loadManifests();
const tools = new ToolRegistry(manifests).available(new Set(['camera', 'share', 'online', 'server']));
const clean = createCleaner(lexicon);

// The slot test kit: every intent engine has to pass the same phrases.
for (const engine of adapters.filter((a) => a.slot === 'intent')) {
  const config: EngineConfig = { ...engineConfig, intent: { default: engine.info.id, fallback: [] } };
  const route = createRouter(new EngineHost(adapters, config, phone), clean, tools);

  describe(`intent engine "${engine.info.id}"`, () => {
    for (const tool of tools) {
      it.each(tool.examples)(`${tool.id}: %s`, async (phrase) => {
        const result = await route(phrase);
        expect(result.kind === 'open' && result.tool.id).toBe(tool.id);
      });
    }
    // Phrases no tool lists as an example, so the engine cannot just memorise them.
    it.each(heldOut.open)('new phrase: $say', async ({ say, tool }) => {
      const result = await route(say);
      expect(result.kind === 'open' && result.tool.id).toBe(tool);
    });
    it('does not open the QR reader for making one', async () => { for (const say of ['qr code banau', 'make a qr code', 'QR बनाइदेऊ']) { const r = await route(say); expect(r.kind === 'open' ? r.tool.id : r.kind).not.toBe('read-text'); } });
    // Speech recognisers write Devanagari with joined endings, and numbers in words.
    it.each(heldOut.spoken)('spoken: $say', async ({ say, tool }) => {
      const result = await route(say);
      expect(result.kind === 'open' && result.tool.id).toBe(tool);
    });
    // With a file in the box, "this" is that file, and the tools that open it are asked first.
    const withFile = async (say: string, kind: FileKind) => {
      const fit = tools.filter((t) => t.opens?.includes(kind));
      if (plainlyOther(clean(say), tools, fit)) return route(say);
      const first = await createRouter(new EngineHost(adapters, config, phone), clean, fit, WITH_FILE)(aboutFile(say, kind));
      return first.kind === 'open' ? first : route(say);
    };
    it.each([...heldOut.withFile, ...heldOut.notAboutFile])('with a $file: $say', async ({ say, file, tool }) => {
      const result = await withFile(say, file as FileKind);
      expect(result.kind === 'open' ? result.tool.id : result.kind).toBe(tool);
    });
    // When several tools fit equally well, all of them are offered.
    it.each(heldOut.offers)('offers: $say', async ({ say, tools: wanted }) => {
      const result = await route(say);
      expect(result.kind === 'choose' && result.tools.map((t) => t.id).sort()).toEqual(wanted);
    });
    it.each(heldOut.notOpen)('does not guess: %s', async (phrase) => {
      expect((await route(phrase)).kind).not.toBe('open');
    });
  });
}

describe('values read from a phrase', () => {
  it.each(heldOut.slots)('$say', ({ say, tool, slots }) => {
    expect(manifests[tool]!.readSlots!(clean(say))).toEqual(slots);
  });
});

describe('numbers in words', () => {
  it.each([
    ['पाँच सय', '500'], ['दुई सय पच्चीस', '225'], ['एक लाख बीस हजार', '120000'], ['दुई करोड पचास लाख', '25000000'], ['सय', '100'], ['डेढ सय', '150'],
    ['पाँच लाख दुई सय', '500200'], ['साढे सात हजार', '7500'], ['सवा दुई', '2.25'], ['पौने तीन', '2.75'], ['5 lakh 20 hajar', '520000'], ['1.5 लाख', '150000'],
    ['twenty five', '25'], ['two hundred thirty four', '234'], ['three hundred thousand', '300000'], ['two thousand twenty four', '2024'], ['one hundred five', '105'],
    ['300 400', '300 400'], ['दुई तीन', '2 3'], ['2081 5 12', '2081 5 12'], ['जग्गा ठूलो छ', 'जग्गा ठूलो छ'], ['छ रोपनी', '6 रोपनी'], ['photo 5', 'photo 5'],
  ])('%s', (said, digits) => expect(joinNumbers(said.split(' ')).join(' ')).toBe(digits));
  it('leaves a sentence without them alone', () => {
    expect(numbersFromWords('5 lakh  ko 2%')).toBe('5 lakh  ko 2%');
    expect(numbersFromWords('पाँच लाखको दुई प्रतिशत')).toBe('500000 को 2 प्रतिशत');
  });
});
