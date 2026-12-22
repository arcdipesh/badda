import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MOODS, ToolRegistry, convertLand, createTalk, reply, toBighaParts, toRopaniParts, type ReplyBank } from '@badda/core';
import replies from '../data/replies.json';
import says from '../data/talk.json';
import { loadManifests } from './helpers';

describe('land units', () => {
  it('match the standard definitions', () => {
    expect(convertLand(1, 'ropani', 'aana')).toBe(16);
    expect(convertLand(1, 'aana', 'paisa')).toBe(4);
    expect(convertLand(1, 'paisa', 'daam')).toBe(4);
    expect(convertLand(1, 'bigha', 'kattha')).toBeCloseTo(20, 10);
    expect(convertLand(1, 'kattha', 'dhur')).toBeCloseTo(20, 10);
    expect(convertLand(1, 'ropani', 'sqm')).toBeCloseTo(508.737, 3);
    expect(convertLand(1, 'bigha', 'sqm')).toBeCloseTo(6772.632, 3);
    expect(convertLand(1, 'aana', 'sqft')).toBe(342.25);
  });
  it('split into parts without rounding surprises', () => {
    expect(toRopaniParts(2.5, 'ropani')).toEqual([2, 8, 0, 0]);
    expect(toRopaniParts(15.99999999, 'aana')).toEqual([1, 0, 0, 0]);
    expect(toBighaParts(41, 'kattha')).toEqual([2, 1, 0]);
    expect(toRopaniParts(0, 'sqm')).toEqual([0, 0, 0, 0]);
  });
});

describe('registry', () => {
  it('accepts every tool in tools/', async () => {
    const manifests = await loadManifests();
    expect(new ToolRegistry(manifests).available(new Set()).length).toBeGreaterThan(0);
  });
  it('explains a wrong id and hides tools the device cannot run', async () => {
    const land = (await loadManifests())['land-units']!;
    expect(() => new ToolRegistry({ other: land })).toThrow('expected "other"');
    const registry = new ToolRegistry({ 'land-units': { ...land, needs: ['camera'] } });
    expect(registry.available(new Set())).toEqual([]);
    expect(registry.available(new Set(['camera']))).toHaveLength(1);
  });
});

it('every mood has its drawing, in the three brand colours', () => {
  for (const mood of MOODS) {
    const drawing = readFileSync(`brand/mascot/${mood}.svg`, 'utf8');
    const colours = new Set((drawing.match(/#[0-9a-f]{3,6}\b/gi) ?? []).map((c) => c.toUpperCase()));
    expect([...colours].every((c) => ['#003893', '#FFFFFF', '#DC143C'].includes(c)), mood).toBe(true);
  }
});

describe("Badda's lines", () => {
  const bank: ReplyBank = replies;
  it('fill in values', () => {
    expect(reply(bank, 'photo-done', 'casual', 'en', { from: '2 MB', to: '190 KB' })).toBe('La, bhayo! 2 MB bata 190 KB.');
  });
  it('exist in every register and language, with the same placeholders', () => {
    for (const [key, entry] of Object.entries(bank)) {
      expect(MOODS, key).toContain(entry.mood);
      const lines = (['casual', 'friendly', 'formal'] as const).flatMap((r) => [entry[r].en, entry[r].ne]);
      const holes = lines.map((l) => (l.match(/\{\w+\}/g) ?? []).sort().join());
      expect(lines.every(Boolean), key).toBe(true);
      expect(new Set(holes).size, key).toBe(1);
    }
  });
});

describe('how Badda talks', () => {
  // The lowest form in Nepali: fine to understand, never to say.
  const LOW = /\b(tero|taile|talai|aija|gareko chhas|\w+chhas|de na|bhan\.|hera? tan)\b|(?<![\p{L}\p{M}])(तँ|तेरो|तैँले|तैंले|तँलाई|आइज|जा|दे|[\p{L}\p{M}]+(छस्|इस्|लास्))(?![\p{L}\p{M}])/iu;
  it('keeps to timi and hajur in every line', () => {
    const lines = Object.entries(replies).flatMap(([key, r]) => (['casual', 'friendly', 'formal'] as const).flatMap((how) => [r[how].en, r[how].ne].map((text) => `${key}: ${text}`)));
    expect(lines.filter((l) => LOW.test(l))).toEqual([]);
    for (const low of ['Tero palo.', 'तेरो पालो।', 'ल आइज, खेलौं!', 'कति हात उठाउँछस्?', 'JPG कि PNG दे न।']) expect(low).toMatch(LOW);
  });
});

describe('dark mode', () => {
  it('has the same colours whether the device or the person asks for it', () => {
    const css = readFileSync('apps/web/src/style.css', 'utf8'), clean = (text?: string) => text?.replace(/\s+/g, ' ').trim();
    const device = /:root:not\(\[data-theme='light'\]\) \{(.*?)\}/s.exec(css)?.[1], person = /:root\[data-theme='dark'\] \{(.*?)\}/s.exec(css)?.[1];
    expect(clean(device)).toContain('color-scheme: dark');
    expect(clean(person)).toBe(clean(device));
  });
});

describe('talking to Badda himself', () => {
  const talk = createTalk(says);
  it.each([['kasto cha ta badda', 'talk-how'], ['What can you do?', 'talk-can'], ['timi ko hau', 'talk-who'], ['धन्यवाद है', 'talk-thanks'], ['Namaste!', 'talk-hello'], ['help me scan this', null], ['photo kasto cha', null], ['', null]])('%s', (said, key) => expect(talk(said)).toBe(key));
  it('has a line for each', () => expect(Object.keys(says).filter((k) => !(k in replies))).toEqual([]));
});
