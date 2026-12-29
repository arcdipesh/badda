import { linesOf, type Caption } from './caption';

/** Everything that can be changed about how a photo looks. The photo itself is never touched: each change is worked out again from the original. */
export interface Rect { x: number; y: number; w: number; h: number }
export interface Edit {
  /** Degrees to the right: 0, 90, 180 or 270. */
  turn: number;
  /** Left and right swapped, after turning. */
  flip: boolean;
  /** A few degrees, to straighten a leaning photo. */
  tilt: number;
  /** The part that is kept, as shares of the turned photo. */
  crop: Rect;
  /** -100 to 100. */
  light: number;
  contrast: number;
  colour: number;
  warm: number;
  /** 0 to 100. */
  sharp: number;
  blur: number;
  /** Written over everything else, so light and turning do not change it. */
  caption: Caption | null;
}
export type Dial = 'light' | 'contrast' | 'colour' | 'warm' | 'sharp' | 'blur';
export const DIALS: [Dial, low: number][] = [['light', -100], ['contrast', -100], ['colour', -100], ['warm', -100], ['sharp', 0], ['blur', 0]];
export const WHOLE: Rect = { x: 0, y: 0, w: 1, h: 1 };
export const NONE: Edit = { turn: 0, flip: false, tilt: 0, crop: WHOLE, light: 0, contrast: 0, colour: 0, warm: 0, sharp: 0, blur: 0, caption: null };

export interface Size { width: number; height: number }
/** The photo's size after turning. */
export const turned = ({ width, height }: Size, turn: number): Size => (turn % 180 ? { width: height, height: width } : { width, height });
export const isWhole = ({ x, y, w, h }: Rect) => x < 1e-4 && y < 1e-4 && w > 0.9999 && h > 0.9999;
export const untouched = (e: Edit) => !e.turn && !e.flip && !e.tilt && isWhole(e.crop) && !linesOf(e.caption).length && DIALS.every(([dial]) => !e[dial]);

const right = ({ x, y, w, h }: Rect): Rect => ({ x: 1 - y - h, y: x, w: h, h: w });
const across = (r: Rect): Rect => ({ ...r, x: 1 - r.x - r.w });
/** Turns what is on the screen, so a flipped photo turns the way it looks. The kept part turns with it. */
export function turn(e: Edit, degrees: number): Edit {
  let crop = e.crop;
  const steps = (((degrees / 90) % 4) + 4) % 4;
  for (let i = 0; i < steps; i++) crop = right(crop);
  return { ...e, crop, turn: (e.turn + (e.flip ? 4 - steps : steps) * 90) % 360 };
}
/** Left to right, or top to bottom. */
export function flip(e: Edit, over = false): Edit {
  const done = { ...e, flip: !e.flip, tilt: -e.tilt || 0, crop: across(e.crop) };
  return over ? turn(done, 180) : done;
}

/** The biggest part with this shape. What is cut from a tall photo comes mostly off the bottom, because heads are near the top. */
export function shaped(ratio: number, { width, height }: Size): Rect {
  const w = Math.min(1, (ratio * height) / width), h = Math.min(1, width / ratio / height);
  return { x: (1 - w) / 2, y: (1 - h) * 0.25, w, h };
}
const LEAST = 0.04, clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));
/** Moves one corner, 0 to 3 from the top left clockwise, while the opposite one stays. `shape` is width over height, in shares. */
export function pull(r: Rect, corner: number, x: number, y: number, shape: number | null): Rect {
  const toRight = corner === 1 || corner === 2, toBottom = corner >= 2;
  const ax = toRight ? r.x : r.x + r.w, ay = toBottom ? r.y : r.y + r.h;
  const roomX = toRight ? 1 - ax : ax, roomY = toBottom ? 1 - ay : ay;
  let w = clamp(toRight ? x - ax : ax - x, Math.min(LEAST, roomX), roomX), h = clamp(toBottom ? y - ay : ay - y, Math.min(LEAST, roomY), roomY);
  if (shape) {
    w = Math.min(Math.max(w, h * shape), roomX, roomY * shape);
    h = w / shape;
  }
  return { x: toRight ? ax : ax - w, y: toBottom ? ay : ay - h, w, h };
}
export const slide = (r: Rect, dx: number, dy: number): Rect => ({ ...r, x: clamp(r.x + dx, 0, 1 - r.w), y: clamp(r.y + dy, 0, 1 - r.h) });

type Paper = Pick<CanvasRenderingContext2D, 'translate' | 'scale' | 'rotate'>;
/** Sets up a canvas of `out` so that drawing the photo around the middle gives the kept part. */
export function place(paper: Paper, photo: Size, e: Edit, out: Size) {
  const frame = turned(photo, e.turn), angle = (e.tilt * Math.PI) / 180, sin = Math.abs(Math.sin(angle)), cos = Math.cos(angle);
  const w = e.crop.w * frame.width, h = e.crop.h * frame.height, scale = Math.max(out.width / w, out.height / h);
  paper.translate(out.width / 2, out.height / 2);
  paper.scale(scale, scale);
  paper.translate((0.5 - e.crop.x - e.crop.w / 2) * frame.width, (0.5 - e.crop.y - e.crop.h / 2) * frame.height);
  paper.rotate(angle);
  // Just enough bigger that straightening leaves no empty corners.
  const zoom = Math.max(cos + (sin * frame.height) / frame.width, cos + (sin * frame.width) / frame.height);
  paper.scale(e.flip ? -zoom : zoom, zoom);
  paper.rotate((e.turn * Math.PI) / 180);
}

/** Mean of the square around each point, in time that does not depend on the square's size. */
function soften(from: Uint8ClampedArray, width: number, height: number, radius: number): Uint8ClampedArray {
  const pass = (source: Uint8ClampedArray, lines: number, length: number, line: number, step: number) => {
    const to = new Uint8ClampedArray(source.length);
    for (let n = 0; n < lines; n++) {
      const at = n * line;
      let sum = 0, count = 0;
      for (let i = 0; i < Math.min(radius, length); i++) { sum += source[at + i * step]!; count++; }
      for (let i = 0; i < length; i++) {
        if (i + radius < length) { sum += source[at + (i + radius) * step]!; count++; }
        if (i - radius - 1 >= 0) { sum -= source[at + (i - radius - 1) * step]!; count--; }
        to[at + i * step] = sum / count;
      }
    }
    return to;
  };
  return pass(pass(from, height, width, width, 1), width, height, 1, width);
}

/** Changes light, colour and sharpness in place. Sizes follow the picture, so a small preview looks like the full photo. */
export function adjust(data: Uint8ClampedArray, width: number, height: number, e: Edit) {
  const n = width * height, long = Math.max(width, height);
  if (e.blur) {
    const radius = Math.max(1, Math.round((e.blur / 100) * long * 0.02)), plane = new Uint8ClampedArray(n);
    for (let c = 0; c < 3; c++) {
      for (let i = 0; i < n; i++) plane[i] = data[i * 4 + c]!;
      const soft = soften(soften(plane, width, height, radius), width, height, radius);
      for (let i = 0; i < n; i++) data[i * 4 + c] = soft[i]!;
    }
  }
  if (e.sharp) {
    const grey = new Uint8ClampedArray(n);
    for (let i = 0; i < n; i++) grey[i] = 0.299 * data[i * 4]! + 0.587 * data[i * 4 + 1]! + 0.114 * data[i * 4 + 2]!;
    const soft = soften(grey, width, height, Math.max(1, Math.round(long / 1200))), much = (e.sharp / 100) * 1.8;
    for (let i = 0; i < n; i++) {
      // The rim of a cut-out would get a dark line.
      if (data[i * 4 + 3]! < 250) continue;
      const more = (grey[i]! - soft[i]!) * much;
      for (let c = 0; c < 3; c++) data[i * 4 + c]! += more;
    }
  }
  if (!e.light && !e.contrast && !e.colour && !e.warm) return;
  // Light bends the middle and leaves black black and white white, so faces brighten and the sky does not burn out.
  const bend = 2 ** (-e.light / 60), slope = 1 + e.contrast / (e.contrast > 0 ? 100 : 160), table = new Float32Array(256);
  for (let v = 0; v < 256; v++) table[v] = clamp(((v / 255) ** bend - 0.5) * slope + 0.5, 0, 1) * 255;
  const colour = 1 + e.colour / 100, red = 1 + e.warm * 0.0018, green = 1 + e.warm * 0.0003, blue = 1 - e.warm * 0.0024;
  for (let i = 0; i < data.length; i += 4) {
    const r = table[data[i]!]!, g = table[data[i + 1]!]!, b = table[data[i + 2]!]!, grey = 0.299 * r + 0.587 * g + 0.114 * b;
    data[i] = (grey + (r - grey) * colour) * red;
    data[i + 1] = (grey + (g - grey) * colour) * green;
    data[i + 2] = (grey + (b - grey) * colour) * blue;
  }
}

/** Looks at how light and flat the photo is, and says what would help. */
export function improve(data: Uint8ClampedArray): Pick<Edit, 'light' | 'contrast' | 'colour' | 'sharp'> {
  const counts = new Uint32Array(256);
  let seen = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3]! < 128) continue;
    counts[Math.round(0.299 * data[i]! + 0.587 * data[i + 1]! + 0.114 * data[i + 2]!)]!++;
    seen++;
  }
  const at = (share: number) => { let sum = 0, v = 0; while (v < 255 && (sum += counts[v]!) < seen * share) v++; return v / 255; };
  const low = at(0.02), middle = clamp(at(0.5), 0.02, 0.98), high = at(0.98);
  const light = clamp(-60 * Math.log2(Math.log(0.46) / Math.log(middle)) * 0.6, -25, 50);
  return { light: Math.round(light) || 0, contrast: Math.round(clamp((1 / Math.max(0.2, high - low) - 1) * 60, 0, 35)), colour: 8, sharp: 15 };
}
