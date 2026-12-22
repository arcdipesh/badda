import type { Corner, EngineAdapter } from '@badda/core';

/** Long side of the small copy the search runs on. */
const SIDE = 360;
const TURNS = 180;
const MAX_LINES = 26;

interface Line { angle: number; far: number; border: boolean }
interface Edges {
  width: number;
  height: number;
  /** Strength of each edge dot, 0 where there is none. */
  strength: Float32Array;
  /** Direction across the edge, towards the brighter side. */
  angle: Float32Array;
}

function shrink({ data, width, height }: ImageData) {
  const scale = Math.min(1, SIDE / Math.max(width, height));
  const w = Math.max(8, Math.round(width * scale)), h = Math.max(8, Math.round(height * scale));
  const planes = [0, 1, 2].map(() => new Float32Array(w * h));
  for (let y = 0; y < h; y++) {
    const y0 = Math.floor((y * height) / h), y1 = Math.max(y0 + 1, Math.floor(((y + 1) * height) / h));
    for (let x = 0; x < w; x++) {
      const x0 = Math.floor((x * width) / w), x1 = Math.max(x0 + 1, Math.floor(((x + 1) * width) / w));
      const count = (y1 - y0) * (x1 - x0);
      for (let c = 0; c < 3; c++) {
        let sum = 0;
        for (let sy = y0; sy < y1; sy++) for (let sx = x0; sx < x1; sx++) sum += data[(sy * width + sx) * 4 + c]!;
        planes[c]![y * w + x] = sum / count;
      }
    }
  }
  return { w, h, planes: planes.map((p) => soften(p, w, h)) };
}

/** Blurs grass, wood grain and print, and keeps long straight edges. */
function soften(source: Float32Array, w: number, h: number): Float32Array {
  const weights = [1, 6, 15, 20, 15, 6, 1];
  let from = source;
  for (const [dx, dy] of [[1, 0], [0, 1]] as const) {
    const to = new Float32Array(from.length);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let sum = 0;
        for (let k = -3; k <= 3; k++) {
          const sx = Math.min(w - 1, Math.max(0, x + k * dx)), sy = Math.min(h - 1, Math.max(0, y + k * dy));
          sum += from[sy * w + sx]! * weights[k + 3]!;
        }
        to[y * w + x] = sum / 64;
      }
    }
    from = to;
  }
  return from;
}

function findEdges(image: ImageData): Edges {
  const { w, h, planes } = shrink(image);
  const size = new Float32Array(w * h), angle = new Float32Array(w * h);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      let gx = 0, gy = 0, best = 0, lightX = 0, lightY = 0;
      for (const p of planes) {
        const a = p[i - w - 1]!, b = p[i - w]!, c = p[i - w + 1]!, d = p[i - 1]!, f = p[i + 1]!, g = p[i + w - 1]!, k = p[i + w]!, m = p[i + w + 1]!;
        const px = c + 2 * f + m - a - 2 * d - g, py = g + 2 * k + m - a - 2 * b - c;
        lightX += px;
        lightY += py;
        const strength = Math.hypot(px, py);
        // Paper and table can be equally bright but differ in one colour.
        if (strength > best) [best, gx, gy] = [strength, px, py];
      }
      if (gx * lightX + gy * lightY < 0) [gx, gy] = [-gx, -gy];
      size[i] = best / 8;
      angle[i] = Math.atan2(gy, gx);
    }
  }
  // Keep only the crest of each edge.
  const strength = new Float32Array(w * h);
  for (let y = 2; y < h - 2; y++) {
    for (let x = 2; x < w - 2; x++) {
      const i = y * w + x, value = size[i]!;
      if (value < 1.2) continue;
      const ox = Math.round(Math.cos(angle[i]!)), oy = Math.round(Math.sin(angle[i]!));
      if (value >= size[i + oy * w + ox]! && value > size[i - oy * w - ox]!) strength[i] = value;
    }
  }
  return { width: w, height: h, strength, angle };
}

/** Straight lines, strongest first, found by letting every edge dot vote (a Hough transform). */
function findLines({ width, height, strength, angle }: Edges): Line[] {
  const reach = Math.ceil(Math.hypot(width, height)), span = 2 * reach + 1;
  const votes = new Float32Array(TURNS * span);
  const cos = Array.from({ length: TURNS }, (_, t) => Math.cos((t * Math.PI) / TURNS));
  const sin = Array.from({ length: TURNS }, (_, t) => Math.sin((t * Math.PI) / TURNS));
  const crest = strength.filter((s) => s > 0).sort();
  const usual = crest[Math.floor(crest.length * 0.6)] ?? 1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x, s = strength[i]!;
      if (!s) continue;
      const weight = Math.min(1.5, s / usual), middle = Math.round((angle[i]! * TURNS) / Math.PI);
      for (let k = -4; k <= 4; k++) {
        const t = (((middle + k) % TURNS) + TURNS) % TURNS;
        const cell = t * span + Math.round(x * cos[t]! + y * sin[t]!) + reach;
        votes[cell] = votes[cell]! + weight;
      }
    }
  }
  const lines: Line[] = [];
  const least = Math.min(width, height) * 0.14;
  while (lines.length < MAX_LINES) {
    let top = 0;
    for (let i = 1; i < votes.length; i++) if (votes[i]! > votes[top]!) top = i;
    if (votes[top]! < least) break;
    const turn = Math.floor(top / span), far = (top % span) - reach;
    lines.push({ angle: (turn * Math.PI) / TURNS, far, border: false });
    for (let dt = -5; dt <= 5; dt++) {
      // Past half a turn a line is the same with its distance reversed.
      const t = turn + dt, wrap = t < 0 || t >= TURNS;
      const row = (t + TURNS) % TURNS, centre = (wrap ? -far : far) + reach;
      for (let df = -7; df <= 7; df++) if (centre + df >= 0 && centre + df < span) votes[row * span + centre + df] = 0;
    }
  }
  // A page may run past the edge of the photo.
  lines.push(
    { angle: 0, far: 1, border: true }, { angle: 0, far: width - 2, border: true },
    { angle: Math.PI / 2, far: 1, border: true }, { angle: Math.PI / 2, far: height - 2, border: true },
  );
  return lines;
}

function cross(a: Line, b: Line): [number, number] | null {
  const det = Math.sin(b.angle - a.angle);
  if (Math.abs(det) < 0.35) return null;
  return [
    (a.far * Math.sin(b.angle) - b.far * Math.sin(a.angle)) / det,
    (b.far * Math.cos(a.angle) - a.far * Math.cos(b.angle)) / det,
  ];
}

/** How well real edges lie under one side, and how often the inside is the brighter one. */
function support(edges: Edges, [ax, ay]: number[], [bx, by]: number[], [mx, my]: number[]) {
  const { width, height, strength, angle } = edges;
  const length = Math.hypot(bx! - ax!, by! - ay!);
  let nx = (by! - ay!) / length, ny = (ax! - bx!) / length;
  if ((mx! - ax!) * nx + (my! - ay!) * ny < 0) [nx, ny] = [-nx, -ny];
  const steps = Math.max(12, Math.round(length / 3));
  let hits = 0, bright = 0;
  for (let s = 0; s < steps; s++) {
    const t = 0.04 + (0.92 * (s + 0.5)) / steps, px = ax! + (bx! - ax!) * t, py = ay! + (by! - ay!) * t;
    for (const off of [0, 1, -1, 2, -2]) {
      const x = Math.round(px + nx * off), y = Math.round(py + ny * off);
      if (x < 0 || y < 0 || x >= width || y >= height) continue;
      const i = y * width + x;
      if (!strength[i]) continue;
      const along = Math.cos(angle[i]!) * nx + Math.sin(angle[i]!) * ny;
      if (Math.abs(along) < 0.88) continue;
      hits++;
      if (along > 0) bright++;
      break;
    }
  }
  return { found: hits / steps, bright: hits ? bright / hits : 0 };
}

export function findPage(image: ImageData): { corners: Corner[]; confidence: number } | null {
  const edges = findEdges(image);
  const { width, height } = edges;
  const lines = findLines(edges);
  const pairs: [Line, Line][] = [];
  lines.forEach((a, i) => lines.slice(i + 1).forEach((b) => {
    const turn = Math.abs(a.angle - b.angle);
    if (Math.min(turn, Math.PI - turn) < 0.6) pairs.push([a, b]);
  }));

  let best: { score: number; confidence: number; quad: [number, number][] } | null = null;
  const seen = new Map<string, ReturnType<typeof support>>();
  for (let i = 0; i < pairs.length; i++) {
    const [a, b] = pairs[i]!;
    for (let j = i + 1; j < pairs.length; j++) {
      const [c, d] = pairs[j]!;
      if (a === c || a === d || b === c || b === d) continue;
      if ([a, b, c, d].filter((l) => l.border).length > 2) continue;
      const quad = [cross(a, c), cross(c, b), cross(b, d), cross(d, a)];
      if (quad.some((p) => !p || p[0] < -width * 0.04 || p[1] < -height * 0.04 || p[0] > width * 1.04 || p[1] > height * 1.04)) continue;
      const points = quad as [number, number][];
      const turns = points.map((p, k) => {
        const q = points[(k + 1) % 4]!, r = points[(k + 2) % 4]!;
        return (q[0] - p[0]) * (r[1] - q[1]) - (q[1] - p[1]) * (r[0] - q[0]);
      });
      if (!(turns.every((t) => t > 0) || turns.every((t) => t < 0))) continue;
      const area = Math.abs(points.reduce((sum, p, k) => {
        const q = points[(k + 1) % 4]!;
        return sum + p[0] * q[1] - q[0] * p[1];
      }, 0)) / 2 / (width * height);
      if (area < 0.1) continue;
      const middle = [0, 1].map((k) => points.reduce((sum, p) => sum + p[k]!, 0) / 4);
      const sides = [a, c, b, d].map((line, k) => {
        // Side k runs between the corners that lie on its line.
        const from = points[(k + 3) % 4]!, to = points[k]!;
        if (line.border) return { found: 0.45, bright: 0.5 };
        const key = [from, to].flat().map((v) => Math.round(v)).join() + (middle[0]! > from[0]) + (middle[1]! > from[1]);
        let value = seen.get(key);
        if (!value) seen.set(key, (value = support(edges, from, to, middle)));
        return value;
      });
      const found = sides.map((s) => s.found);
      const weakest = Math.min(...found), mean = found.reduce((x, y) => x + y, 0) / 4;
      if (weakest < 0.25) continue;
      const bright = sides.reduce((x, s) => x + s.bright, 0) / 4;
      const confidence = 0.5 * weakest + 0.5 * mean;
      const score = confidence * (0.7 + 0.3 * bright) * Math.pow(area, 0.22);
      if (!best || score > best.score) best = { score, confidence, quad: points };
    }
  }
  if (!best) return null;

  // Clockwise from the top left.
  const [cx, cy] = [0, 1].map((k) => best.quad.reduce((sum, p) => sum + p[k]!, 0) / 4) as [number, number];
  const around = [...best.quad].sort((p, q) => Math.atan2(p[1] - cy, p[0] - cx) - Math.atan2(q[1] - cy, q[0] - cx));
  const first = around.reduce((low, p, k) => (p[0] + p[1] < around[low]![0] + around[low]![1] ? k : low), 0);
  const limit = (v: number) => Math.min(1, Math.max(0, v));
  const corners = around.map((_, k) => around[(first + k) % 4]!).map(([x, y]) => ({ x: limit((x + 0.5) / width), y: limit((y + 0.5) / height) }));
  return { corners, confidence: best.confidence };
}

/** Badda's own page finder: long straight lines, joined into the best four-sided shape. */
export const lineScanEdges: EngineAdapter<'scan-edges'> = {
  slot: 'scan-edges',
  info: { id: 'lines', version: '1', name: 'Badda edges', licence: 'Apache-2.0', downloadBytes: 0 },
  supports: () => true,
  load: async () => ({ run: async ({ image }) => findPage(image) }),
};
