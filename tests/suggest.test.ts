import { describe, expect, it } from 'vitest';
import { ToolRegistry, looksWritten, suggest, type FileFacts } from '@badda/core';
import { loadManifests } from './helpers';

const KB = 1024, tools = new ToolRegistry(await loadManifests()).available(new Set(['camera', 'share', 'online', 'server']));
const offer = (about: Partial<FileFacts>) => {
  const facts: FileFacts = { kind: 'photo', count: 1, bytes: 3000 * KB, name: 'a.jpg', end: 'jpg', width: 3000, height: 4000, written: false, clear: false, ...about };
  const fit = tools.filter((t) => t.opens?.includes(facts.kind) && (facts.count === 1 || t.opensMany));
  return suggest(fit, facts, [facts.kind]).map((s) => s.action.label.en);
};

describe('what Badda offers for a file', () => {
  it.each<[string, Partial<FileFacts>, string[]]>([
    ['a photo of someone', {}, ['Under 200 KB', 'Remove background', 'Passport size']],
    ['a photo of a letter', { written: true }, ['Clean up as a scan', 'Read the text', 'Make a PDF']],
    ['an iPhone photo', { end: 'heic', width: undefined, height: undefined, written: undefined }, ['Save as JPG', 'Under 200 KB']],
    ['a cut-out', { after: 'cutout', clear: true, end: 'png' }, ['White background', 'Passport size', 'Make a link']],
    ['a photo that was just made small', { after: 'photo', bytes: 190 * KB }, ['Remove background', 'Passport size', 'Under 100 KB']],
    ['several photos', { count: 3 }, ['Make a PDF']],
    ['a big PDF', { kind: 'pdf', end: 'pdf', name: 'a.pdf' }, ['Make it smaller', 'Pick pages']],
    ['a PDF that was just made small', { kind: 'pdf', end: 'pdf', name: 'a-small.pdf', after: 'pdf', bytes: 400 * KB }, ['Make a link', 'Pick pages']],
    ['several PDFs', { kind: 'pdf', end: 'pdf', count: 2 }, ['Join them']],
    ['marks in a table', { kind: 'table', end: 'csv', text: 'name,mark\nRam,45' }, ['Averages and tests', 'Put on a board']],
    ['old Nepali text', { kind: 'text', end: 'txt', text: "g]kfnsf] ;+ljwfg cg';f/ ;/sf/n] of] lg0f{o u/]sf] xf] ." }, ['Preeti to Unicode']],
    ['a list', { kind: 'text', end: 'txt', text: 'House\n  Land\n  Design' }, ['Put on a board']],
  ])('%s', (_, about, first) => expect(offer(about).slice(0, first.length)).toEqual(first));
  it('never offers what was just done', () => {
    expect(offer({ after: 'photo', width: 413, height: 531, bytes: 40 * KB })).not.toContain('Passport size');
    expect(offer({ after: 'cutout', clear: true })).not.toContain('Remove background');
    expect(offer({ kind: 'pdf', name: 'a-small.pdf', after: 'pdf' })).not.toContain('Make it smaller');
  });
  it('always has something to offer, and never too much', () => {
    for (const written of [true, false, undefined]) for (const clear of [true, false]) for (const bytes of [10, 100, 220, 5000]) for (const after of [undefined, 'photo', 'cutout']) {
      const n = offer({ written, clear, bytes: bytes * KB, after }).length;
      expect(n).toBeGreaterThan(1);
      expect(n).toBeLessThan(7);
    }
  });
});

describe('seeing writing', () => {
  /** Rows of short dark strokes on light paper, or one large dark shape. */
  const picture = (ink: (x: number, y: number) => boolean, paper = 235) => Uint8ClampedArray.from({ length: 240 * 320 * 4 }, (_, i) => (i % 4 === 3 ? 255 : ink((i >> 2) % 240, Math.floor((i >> 2) / 240)) ? 40 : paper));
  it('knows a page from a shape', () => {
    const lines = (x: number, y: number) => x > 20 && x < 220 && y % 10 < 3 && (x * 7 + y) % 11 < 8;
    expect(looksWritten(picture(lines), 240, 320)).toBe(true);
    expect(looksWritten(picture(lines, 170), 240, 320)).toBe(true);
    expect(looksWritten(picture((x, y) => Math.hypot(x - 120, y - 160) < 70), 240, 320)).toBe(false);
    expect(looksWritten(picture(() => false), 240, 320)).toBe(false);
    expect(looksWritten(picture(lines, 60), 240, 320)).toBe(false);
  });
});
