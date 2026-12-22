import type { Corner } from '@badda/core';

interface Picture { data: Uint8ClampedArray; width: number; height: number }

const A4 = Math.SQRT2;
export const isA4 = (width: number, height: number) => Math.abs(Math.max(width, height) / Math.min(width, height) / A4 - 1) < 0.005;

/**
 * Width over height of the real page. A tilted page looks squashed, so this works back to the camera's angle
 * (Zhang and He's whiteboard method). A page tilted only one way does not give away the lens, so then it
 * takes the usual one for a phone's main camera.
 */
export function pageShape(corners: Corner[], width: number, height: number): number {
  const [tl, tr, br, bl] = corners.map(({ x, y }) => [(x - 0.5) * width, (y - 0.5) * height, 1]) as [number[], number[], number[], number[]];
  const cross = (a: number[], b: number[]) => [a[1]! * b[2]! - a[2]! * b[1]!, a[2]! * b[0]! - a[0]! * b[2]!, a[0]! * b[1]! - a[1]! * b[0]!];
  const dot = (a: number[], b: number[]) => a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!;
  const k2 = dot(cross(tl, br), bl) / dot(cross(tr, br), bl), k3 = dot(cross(tl, br), tr) / dot(cross(bl, br), tr);
  const across = tr.map((v, i) => k2 * v - tl[i]!), down = bl.map((v, i) => k3 * v - tl[i]!);
  const long = Math.max(width, height);
  let focal2 = -(across[0]! * down[0]! + across[1]! * down[1]!) / (across[2]! * down[2]!);
  const lens = Math.sqrt(focal2) / long;
  const told = Math.abs(across[2]!) > 0.04 && Math.abs(down[2]!) > 0.04 && lens > 0.5 && lens < 2.5;
  // 26 mm on a 36 mm wide frame.
  if (!told) focal2 = (0.72 * long) ** 2;
  const length2 = (v: number[]) => (v[0]! ** 2 + v[1]! ** 2) / focal2 + v[2]! ** 2;
  const ratio = Math.sqrt(length2(across) / length2(down));
  // Nearly A4 is A4.
  for (const paper of [A4, 1 / A4]) if (Math.abs(ratio / paper - 1) < 0.06) return paper;
  return ratio;
}

/** Flattens the four-sided page into a rectangle, turned clockwise by quarter turns. */
export function flatten(photo: Picture, corners: Corner[], turns: number, longest: number): { data: Uint8ClampedArray<ArrayBuffer>; width: number; height: number } {
  const ratio = pageShape(corners, photo.width, photo.height);
  const at = corners.map(({ x, y }) => [x * photo.width - 0.5, y * photo.height - 0.5]) as [number, number][];
  const side = (a: number, b: number) => Math.hypot(at[a]![0] - at[b]![0], at[a]![1] - at[b]![1]);
  const natural = Math.max(side(0, 1), side(3, 2), side(0, 3) * Math.max(1, ratio), side(1, 2) * Math.max(1, ratio));
  const long = Math.min(longest, Math.max(200, Math.round(ratio >= 1 ? natural : Math.max(side(0, 3), side(1, 2)))));
  const across = Math.max(1, Math.round(ratio >= 1 ? long : long * ratio)), down = Math.max(1, Math.round(ratio >= 1 ? long / ratio : long));

  // The mapping from a unit square to the four corners.
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = at as [[number, number], [number, number], [number, number], [number, number]];
  const sx = x0 - x1 + x2 - x3, sy = y0 - y1 + y2 - y3;
  const dx1 = x1 - x2, dx2 = x3 - x2, dy1 = y1 - y2, dy2 = y3 - y2, det = dx1 * dy2 - dx2 * dy1;
  const g = (sx * dy2 - dx2 * sy) / det, h = (dx1 * sy - sx * dy1) / det;
  const a = x1 - x0 + g * x1, b = x3 - x0 + h * x3, d = y1 - y0 + g * y1, e = y3 - y0 + h * y3;

  const turn = ((turns % 4) + 4) % 4;
  const [width, height] = turn % 2 ? [down, across] : [across, down];
  const out = new Uint8ClampedArray(width * height * 4);
  const { data } = photo, maxX = photo.width - 1, maxY = photo.height - 1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const p = (x + 0.5) / width, q = (y + 0.5) / height;
      const u = turn === 0 ? p : turn === 1 ? q : turn === 2 ? 1 - p : 1 - q;
      const v = turn === 0 ? q : turn === 1 ? 1 - p : turn === 2 ? 1 - q : p;
      const depth = g * u + h * v + 1;
      const px = Math.min(maxX, Math.max(0, (a * u + b * v + x0) / depth)), py = Math.min(maxY, Math.max(0, (d * u + e * v + y0) / depth));
      const left = Math.floor(px), top = Math.floor(py), fx = px - left, fy = py - top;
      const i = (top * photo.width + left) * 4, right = left < maxX ? 4 : 0, below = top < maxY ? photo.width * 4 : 0, o = (y * width + x) * 4;
      for (let c = 0; c < 3; c++) {
        const upper = data[i + c]! * (1 - fx) + data[i + right + c]! * fx, lower = data[i + below + c]! * (1 - fx) + data[i + below + right + c]! * fx;
        out[o + c] = upper * (1 - fy) + lower * fy;
      }
      out[o + 3] = 255;
    }
  }
  return { data: out, width, height };
}
