import { describe, expect, it } from 'vitest';
import { ToolRegistry, convertLand, reply, toBighaParts, toRopaniParts, type ReplyBank } from '@badda/core';
import replies from '../data/replies.json';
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

describe("Badda's lines", () => {
  const bank: ReplyBank = replies;
  it('fill in values', () => {
    expect(reply(bank, 'photo-done', 'casual', 'en', { from: '2 MB', to: '190 KB' })).toBe('Sakyo! 2 MB bata 190 KB.');
  });
  it('exist in every register and language, with the same placeholders', () => {
    for (const [key, entry] of Object.entries(bank)) {
      const lines = (['casual', 'friendly', 'formal'] as const).flatMap((r) => [entry[r].en, entry[r].ne]);
      const holes = lines.map((l) => (l.match(/\{\w+\}/g) ?? []).sort().join());
      expect(lines.every(Boolean), key).toBe(true);
      expect(new Set(holes).size, key).toBe(1);
    }
  });
});
