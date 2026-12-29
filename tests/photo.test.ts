import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { NONE, WHOLE, adjust, flip, improve, place, pull, shaped, slide, turn, turned, untouched, type Edit } from '../tools/photo/edit';
import { BLANK, linesOf, measure } from '../tools/photo/caption';
import { readBack, readCaption, readLook } from '../tools/photo/read';
import { brush } from '../tools/cutout/refine';

/** Follows one point of the photo to where it lands on the canvas, by the same steps the canvas takes. */
function lands(photo: { width: number; height: number }, e: Edit, out: { width: number; height: number }, x: number, y: number) {
  let [a, b, c, d, tx, ty] = [1, 0, 0, 1, 0, 0];
  place({
    translate: (dx, dy) => { tx += a * dx + c * dy; ty += b * dx + d * dy; },
    scale: (sx, sy) => { [a, b, c, d] = [a * sx, b * sx, c * sy, d * sy]; },
    rotate: (r) => { const [s, k] = [Math.sin(r), Math.cos(r)]; [a, b, c, d] = [a * k + c * s, b * k + d * s, c * k - a * s, d * k - b * s]; },
  }, photo, e, out);
  const [px, py] = [x - photo.width / 2, y - photo.height / 2];
  return [a * px + c * py + tx, b * px + d * py + ty].map((v) => Math.round(v) + 0);
}
const PHOTO = { width: 400, height: 200 };
/** Where the photo's top left corner ends up. */
const corner = (e: Edit) => lands(PHOTO, e, turned(PHOTO, e.turn), 0, 0);

describe('turning and cropping a photo', () => {
  it('turns and mirrors what is on the screen, in any order', () => {
    expect(corner(NONE)).toEqual([0, 0]);
    expect(corner(turn(NONE, 90))).toEqual([200, 0]);
    expect(corner(flip(NONE))).toEqual([400, 0]);
    expect(corner(flip(NONE, true))).toEqual([0, 200]);
    // Mirrored, the corner is top right. A turn to the right takes it to the bottom right.
    expect(corner(turn(flip(NONE), 90))).toEqual([200, 400]);
    expect(corner(flip(turn(NONE, 90)))).toEqual([0, 0]);
    expect(turn(NONE, 270)).toEqual(turn(turn(NONE, 180), 90));
    expect(untouched(turn(turn(flip(flip(NONE)), 90), -90))).toBe(true);
  });
  it('the kept part turns with the photo', () => {
    const crop = { x: 0, y: 0, w: 0.25, h: 0.5 }, e = { ...NONE, crop }, out = { width: 100, height: 100 };
    expect(lands(PHOTO, e, out, 0, 0)).toEqual([0, 0]);
    for (const after of [turn(e, 90), turn(e, 180), flip(e), flip(e, true), turn(flip(e), 90)]) {
      // The same 100 by 100 pixels stay inside, whatever was done.
      const all = [[0, 0], [100, 0], [100, 100], [0, 100]].map(([x, y]) => lands(PHOTO, after, out, x!, y!).join()).sort();
      expect(all).toEqual(['0,0', '0,100', '100,0', '100,100']);
    }
  });
  it('straightening leaves no empty corners', () => {
    for (const tilt of [-20, -3, 7, 20]) for (const [x, y] of [[0, 0], [400, 0], [400, 200], [0, 200]]) {
      const [a, b] = lands(PHOTO, { ...NONE, tilt }, PHOTO, x!, y!);
      expect(a! <= 1 || a! >= 399 || b! <= 1 || b! >= 199).toBe(true);
    }
  });
  it('keeps heads when a tall photo is cut to shape', () => {
    const square = shaped(1, { width: 300, height: 600 });
    expect([square.w, square.h]).toEqual([1, 0.5]);
    expect(square.y).toBeLessThan(0.2);
    const wide = shaped(1, { width: 600, height: 300 });
    expect(wide).toEqual({ x: 0.25, y: 0, w: 0.5, h: 1 });
  });
  it('corners stay inside, never cross, and keep a fixed shape', () => {
    expect(pull(WHOLE, 2, 0.5, 0.4, null)).toEqual({ x: 0, y: 0, w: 0.5, h: 0.4 });
    expect(pull(WHOLE, 0, 9, 9, null).w).toBeCloseTo(0.04);
    for (let c = 0; c < 4; c++) for (const [x, y] of [[-1, 2], [0.3, 0.9], [2, -1], [0.5, 0.5]]) {
      const r = pull({ x: 0.2, y: 0.1, w: 0.6, h: 0.8 }, c, x!, y!, 0.75);
      expect(r.w / r.h).toBeCloseTo(0.75);
      expect(Math.min(r.x, r.y, 1 - r.x - r.w, 1 - r.y - r.h)).toBeGreaterThan(-1e-9);
    }
    expect(slide({ x: 0.1, y: 0.1, w: 0.5, h: 0.5 }, 2, -2)).toEqual({ x: 0.5, y: 0, w: 0.5, h: 0.5 });
  });
});

describe('light and colour', () => {
  const change = (rgb: number[], e: Partial<Edit>) => { const data = Uint8ClampedArray.from([...rgb, 255]); adjust(data, 1, 1, { ...NONE, ...e }); return [...data]; };
  it('brightens the middle and leaves black and white alone', () => {
    expect(change([90, 90, 90], { light: 40 })[0]).toBeGreaterThan(125);
    expect(change([90, 90, 90], { light: -40 })[0]).toBeLessThan(60);
    expect(change([0, 0, 0], { light: 100 })).toEqual([0, 0, 0, 255]);
    expect(change([255, 255, 255], { light: -100 })).toEqual([255, 255, 255, 255]);
  });
  it('takes colour out, and warms or cools', () => {
    const [r, g, b] = change([200, 60, 20], { colour: -100 });
    expect(new Set([r, g, b]).size).toBe(1);
    const warm = change([120, 120, 120], { warm: 50 }), cool = change([120, 120, 120], { warm: -50 });
    expect(warm[0]! > warm[2]! && cool[0]! < cool[2]!).toBe(true);
  });
  it('sharpens an edge, and blur softens it', () => {
    const edge = () => Uint8ClampedArray.from({ length: 40 * 4 * 4 }, (_, i) => (i % 4 === 3 ? 255 : (i >> 2) % 40 < 20 ? 80 : 160));
    const jump = (e: Partial<Edit>) => { const d = edge(); adjust(d, 40, 4, { ...NONE, ...e }); return d[21 * 4]! - d[18 * 4]!; };
    const step = (e: Partial<Edit>) => { const d = edge(); adjust(d, 40, 4, { ...NONE, ...e }); return d[20 * 4]! - d[19 * 4]!; };
    expect(step({ sharp: 60 })).toBeGreaterThan(80);
    expect(jump({ blur: 100 })).toBeLessThan(80);
  });
  it('sees what would help', () => {
    const photo = (low: number, high: number) => Uint8ClampedArray.from({ length: 4000 }, (_, i) => (i % 4 === 3 ? 255 : low + ((i >> 2) % (high - low))));
    expect(improve(photo(5, 80)).light).toBeGreaterThan(20);
    expect(improve(photo(100, 150)).contrast).toBeGreaterThan(20);
    const good = improve(photo(0, 255));
    expect([Math.abs(good.light) < 12, good.contrast < 6]).toEqual([true, true]);
    expect(improve(new Uint8ClampedArray(400)).contrast).toBeGreaterThanOrEqual(0);
  });
});

describe('what people say about a photo', () => {
  it.each<[string, object]>([
    ['crop gara', { crop: 'free' }], ['फोटो काटिदेऊ', { crop: 'free' }], ['yeslai square banau', { crop: '1:1' }], ['16:9 ma kaatideu', { crop: '16:9' }],
    ['ali ujyalo gardeu', { light: 30 }], ['अलि उज्यालो पार', { light: 30 }], ['photo dark bhayo', { light: 30 }], ['too bright', { light: -30 }], ['andhyaro banau', { light: -30 }], ['brightness ghatau', { light: -30 }],
    ['black & white', { colour: -100 }], ['कालो सेतो बनाऊ', { colour: -100 }], ['contrast badhau', { contrast: 25 }], ['nyano banau', { warm: 30 }],
    ['mirror gara', { flip: 'across' }], ['flip it upside down', { flip: 'over' }], ['baya ghumau', { turn: 270 }],
    ['blur gara', { blur: 35 }], ['blur hataideu', { sharp: 45 }], ['photo blurry cha', { sharp: 45 }], ['ramro banaideu', { look: 'auto' }], ['photo edit garna man lagyo', { look: 'edit' }],
    // Other tools' work, or nobody's.
    ['background blur gara', {}], ['kagaj clear banau', {}], ['aba pdf banau', {}], ['kati bhayo', {}], ['kathmandu ko photo', {}], ['8 aana lai ropani ma', {}],
  ])('%s', (said, wanted) => expect(readLook(said)).toEqual(wanted));
  it('undo and original', () => expect(['undo', 'firta lyau', 'original banau', 'पहिलेकै', 'background undo', 'sano banau'].map(readBack)).toEqual(['undo', 'undo', 'reset', 'reset', null, null]));
});

describe('the name and the date on a photo', () => {
  it.each<[string, object]>([
    ['photo ma naam ra miti lekhideu', { write: 1, date: 'bs' }], ['add name and date', { write: 1, date: 'ad' }], ['फोटोमा नाम र मिति लेखिदेऊ', { write: 1, date: 'bs' }],
    ['photo ma naam Ram Bahadur Thapa ra miti lekhideu', { write: 1, name: 'Ram Bahadur Thapa', date: 'bs' }], ['write the name "Sita K.C." on photo', { write: 1, name: 'Sita K.C.' }],
    ['naam: सीता थापा miti 2083/09/14 rakha', { write: 1, name: 'सीता थापा', date: '2083/09/14' }], ['फोटोमा नाम राम श्रेष्ठ मिति २०८३-०९-१४ राख', { write: 1, name: 'राम श्रेष्ठ', date: '2083-09-14' }],
    ['naam Lekhnath Thapaliya photo ma rakhnus', { write: 1, name: 'Lekhnath Thapaliya' }], ['नाम हरि थपलिया लेखिदिनुहोस्', { write: 1, name: 'हरि थपलिया' }],
    ['photo ma mero naam halideu', { write: 1 }], ['photo ma text lekha', { write: 1 }],
    ['yo photo ko naam k ho', {}], ['text nikala', {}], ['aaja ko miti', {}], ['yo photo rakha', {}],
  ])('%s', (said, wanted) => expect(readCaption(said)).toEqual(wanted));
  it('fits long names, and leaves the photo its place', () => {
    const wide = (line: string, px: number) => line.length * px * 0.55, out = { width: 413, height: 531 };
    const short = measure(['Ram Thapa', '2083-09-14'], 100, out, wide), long = measure(['Prakash Bahadur Shrestha Chhetri Kunwar', '2083-09-14'], 100, out, wide);
    expect(short.px).toBeGreaterThan(28);
    expect(wide('Prakash Bahadur Shrestha Chhetri Kunwar', long.px)).toBeLessThanOrEqual(413 * 0.921);
    expect(measure(['A', 'B'], 200, { width: 2000, height: 300 }, wide).strip).toBeLessThanOrEqual(121);
    expect([linesOf(null), linesOf(BLANK), linesOf({ ...BLANK, date: ' 2083 ' })]).toEqual([[], [], ['2083']]);
  });
});

describe('the cut-out brush', () => {
  it('takes away and brings back along the stroke, and says which part changed', () => {
    const solid = new Uint8ClampedArray(100 * 50).fill(255), at = (x: number, y: number) => solid[y * 100 + x];
    expect(brush(solid, 100, 50, [20, 25], [80, 25], 8, false)).toEqual({ left: 12, top: 17, width: 77, height: 17 });
    expect([at(20, 25), at(50, 25), at(80, 25), at(50, 40), at(5, 25)]).toEqual([0, 0, 0, 255, 255]);
    brush(solid, 100, 50, [50, 25], [50, 25], 8, true);
    expect([at(50, 25), at(25, 25)]).toEqual([255, 0]);
    expect(brush(solid, 100, 50, [-50, 0], [-40, 0], 5, false)).toBeNull();
  });
});

it('the look of photo work stays on photo pages: the board and the charts have a .bar, a .frame and a .ring too', () => {
  const css = readFileSync('apps/web/src/style.css', 'utf8'), part = css.slice(css.indexOf('/* Photo work'), css.indexOf('/* The picture gets the room'));
  const rules = part.replace(/\/\*[\s\S]*?\*\//g, '').match(/^[^\s{}][^{]*(?=\{)/gm)!;
  expect(rules.length).toBeGreaterThan(20);
  expect(rules.filter((r) => !r.startsWith('.studio'))).toEqual([]);
});
