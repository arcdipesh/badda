import { describe, expect, it } from 'vitest';
import { EngineHost, ToolRegistry, createCleaner, createRouter, type EngineConfig } from '@badda/core';
import { adapters, engineConfig } from '@badda/engines';
import lexicon from '../data/lexicon.json';
import heldOut from '../data/routing-tests.json';
import { loadManifests, phone } from './helpers';

const manifests = await loadManifests();
const tools = new ToolRegistry(manifests).available(new Set(['camera', 'share', 'online']));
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
