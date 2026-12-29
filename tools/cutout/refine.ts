interface Picture { data: Uint8ClampedArray; width: number; height: number }
interface Mask { mask: Float32Array; width: number; height: number }

/** Side of the copy the edges are worked out on. */
const WORK = 800;

/** Smoothly reads a small grid at any point between 0 and 1. */
function sampler(grid: Float32Array, width: number, height: number) {
  return (u: number, v: number) => {
    const x = Math.min(width - 1, Math.max(0, u * width - 0.5)), y = Math.min(height - 1, Math.max(0, v * height - 0.5));
    const x0 = Math.floor(x), y0 = Math.floor(y), x1 = Math.min(width - 1, x0 + 1), y1 = Math.min(height - 1, y0 + 1);
    const fx = x - x0, fy = y - y0;
    const top = grid[y0 * width + x0]! * (1 - fx) + grid[y0 * width + x1]! * fx;
    const low = grid[y1 * width + x0]! * (1 - fx) + grid[y1 * width + x1]! * fx;
    return top * (1 - fy) + low * fy;
  };
}

/** Mean of the square around each point, in time that does not depend on the square's size. */
function blur(source: Float32Array, width: number, height: number, radius: number): Float32Array {
  const pass = (from: Float32Array, lines: number, length: number, at: (line: number, i: number) => number) => {
    const to = new Float32Array(from.length);
    for (let line = 0; line < lines; line++) {
      let sum = 0, count = 0;
      for (let i = 0; i < Math.min(radius, length); i++) { sum += from[at(line, i)]!; count++; }
      for (let i = 0; i < length; i++) {
        if (i + radius < length) { sum += from[at(line, i + radius)]!; count++; }
        if (i - radius - 1 >= 0) { sum -= from[at(line, i - radius - 1)]!; count--; }
        to[at(line, i)] = sum / count;
      }
    }
    return to;
  };
  return pass(pass(source, height, width, (y, x) => y * width + x), width, height, (x, y) => y * width + x);
}

const light = (d: Uint8ClampedArray, i: number) => (0.299 * d[i]! + 0.587 * d[i + 1]! + 0.114 * d[i + 2]!) / 255;

/**
 * The model's mask is only 320 dots wide. This fits it to the real edges in the photo
 * (a guided filter), then returns how solid each pixel is, from 0 to 255.
 */
export function refineMask(photo: Picture, small: Mask): Uint8ClampedArray {
  const scale = Math.min(1, WORK / Math.max(photo.width, photo.height));
  const w = Math.max(1, Math.round(photo.width * scale)), h = Math.max(1, Math.round(photo.height * scale));
  const read = sampler(small.mask, small.width, small.height);
  const guide = new Float32Array(w * h), mask = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const sy = Math.min(photo.height - 1, Math.floor((y + 0.5) / scale));
    for (let x = 0; x < w; x++) {
      const sx = Math.min(photo.width - 1, Math.floor((x + 0.5) / scale));
      guide[y * w + x] = light(photo.data, (sy * photo.width + sx) * 4);
      mask[y * w + x] = read((x + 0.5) / w, (y + 0.5) / h);
    }
  }
  const radius = Math.max(2, Math.round(Math.max(w, h) / 130)), calm = 4e-4;
  const mean = (list: Float32Array) => blur(list, w, h, radius);
  const times = (a: Float32Array, b: Float32Array) => a.map((v, i) => v * b[i]!);
  const mg = mean(guide), mm = mean(mask), mgm = mean(times(guide, mask)), mgg = mean(times(guide, guide));
  const slope = new Float32Array(w * h), base = new Float32Array(w * h);
  for (let i = 0; i < slope.length; i++) {
    slope[i] = (mgm[i]! - mg[i]! * mm[i]!) / (mgg[i]! - mg[i]! * mg[i]! + calm);
    base[i] = mm[i]! - slope[i]! * mg[i]!;
  }
  const slopeAt = sampler(mean(slope), w, h), baseAt = sampler(mean(base), w, h);

  const solid = new Uint8ClampedArray(photo.width * photo.height);
  for (let y = 0; y < photo.height; y++) {
    const v = (y + 0.5) / photo.height;
    for (let x = 0; x < photo.width; x++) {
      const u = (x + 0.5) / photo.width, i = y * photo.width + x;
      const raw = slopeAt(u, v) * light(photo.data, i * 4) + baseAt(u, v);
      // Firm up the ends, so nothing solid looks foggy and no haze is left behind.
      const t = Math.min(1, Math.max(0, (raw - 0.15) / 0.7));
      solid[i] = t * t * (3 - 2 * t) * 255;
    }
  }
  return solid;
}

/** Share of the photo that is kept, 0 to 1. */
export const kept = (solid: Uint8ClampedArray) => solid.reduce((sum, v) => sum + v, 0) / (255 * solid.length);

/** Puts the subject on a colour, or on nothing when `colour` is null. */
export function place(photo: Picture, solid: Uint8ClampedArray, colour: [number, number, number] | null): Uint8ClampedArray<ArrayBuffer> {
  const out = new Uint8ClampedArray(photo.data);
  for (let i = 0; i < solid.length; i++) {
    const a = solid[i]! / 255;
    if (!colour) out[i * 4 + 3] = photo.data[i * 4 + 3]! * a;
    else {
      const k = a * (photo.data[i * 4 + 3]! / 255);
      for (let c = 0; c < 3; c++) out[i * 4 + c] = photo.data[i * 4 + c]! * k + colour[c]! * (1 - k);
      out[i * 4 + 3] = 255;
    }
  }
  return out;
}

/**
 * One stroke of the brush, from one point to the next: takes away, or brings back what the model missed.
 * The rim of the brush is soft. Returns the box that changed, or null when the stroke was outside.
 */
export function brush(solid: Uint8ClampedArray, width: number, height: number, from: [number, number], to: [number, number], radius: number, back: boolean) {
  const left = Math.max(0, Math.floor(Math.min(from[0], to[0]) - radius)), top = Math.max(0, Math.floor(Math.min(from[1], to[1]) - radius));
  const right = Math.min(width, Math.ceil(Math.max(from[0], to[0]) + radius) + 1), bottom = Math.min(height, Math.ceil(Math.max(from[1], to[1]) + radius) + 1);
  if (left >= right || top >= bottom) return null;
  const dx = to[0] - from[0], dy = to[1] - from[1], long = dx * dx + dy * dy, soft = Math.max(1, radius * 0.25);
  for (let y = top; y < bottom; y++) {
    for (let x = left; x < right; x++) {
      const along = long ? Math.min(1, Math.max(0, ((x - from[0]) * dx + (y - from[1]) * dy) / long)) : 0;
      const much = Math.min(1, (radius - Math.hypot(x - from[0] - along * dx, y - from[1] - along * dy)) / soft) * 255;
      if (much <= 0) continue;
      const i = y * width + x;
      solid[i] = back ? Math.max(solid[i]!, much) : Math.min(solid[i]!, 255 - much);
    }
  }
  return { left, top, width: right - left, height: bottom - top };
}
