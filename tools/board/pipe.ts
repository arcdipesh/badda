import type { Board, Kind, Place } from './graph';

type Spot = { x: number; y: number };
/** Where a line from the middle of a thing leaves its edge, going towards `dx, dy`. */
export function edge(p: Place, kind: Kind, dx: number, dy: number): Spot {
  if (!dx && !dy) return { x: p.x, y: p.y };
  const a = Math.abs(dx) / (p.w / 2), b = Math.abs(dy) / (p.h / 2), t = kind === 'bubble' ? 1 / Math.hypot(a, b) : kind === 'choice' ? 1 / (a + b) : 1 / Math.max(a, b);
  return { x: p.x + dx * t, y: p.y + dy * t };
}
/** Bubbles join wherever they face each other. Boxes join at the middle of a side. */
function port(p: Place, kind: Kind, to: Place): { at: Spot; way: Spot } {
  const dx = to.x - p.x, dy = to.y - p.y, far = Math.hypot(dx, dy) || 1;
  if (kind === 'bubble') return { at: edge(p, kind, dx, dy), way: { x: dx / far, y: dy / far } };
  // The gap between the two decides the side, not the distance between their middles.
  const gapX = Math.abs(dx) - (p.w + to.w) / 2, gapY = Math.abs(dy) - (p.h + to.h) / 2;
  const way = gapY >= gapX ? { x: 0, y: Math.sign(dy) || 1 } : { x: Math.sign(dx) || 1, y: 0 };
  return { at: { x: p.x + (way.x * p.w) / 2, y: p.y + (way.y * p.h) / 2 }, way };
}

export interface Pipe {
  /** The path, for SVG and for a canvas. */
  d: string;
  /** The rings where it meets the two things. */
  ends: [string, string];
  mid: Spot;
  /** Which way it runs in the middle, in degrees. */
  turn: number;
}
const RING = 9, n = (v: number) => Math.round(v * 10) / 10;
/** How far a pipe swings out to miss what lies between, tried in this order. */
const SWINGS = [0, 70, -70, 130, -130, 200, -200, 290, -290];
export function pipe(a: Place, kindA: Kind, b: Place, kindB: Kind, others: Place[] = []): Pipe {
  const across = { x: a.y - b.y, y: b.x - a.x }, wide = Math.hypot(across.x, across.y) || 1, half = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  // Only what lies near can be in the way.
  const near = others.filter((o) => Math.abs(o.x - half.x) < Math.abs(across.y) / 2 + 330 && Math.abs(o.y - half.y) < Math.abs(across.x) / 2 + 330);
  const bent = (swing: number) => {
    const via = { x: half.x + (across.x / wide) * swing, y: half.y + (across.y / wide) * swing, w: 0, h: 0 };
    const p = port(a, kindA, swing ? via : b), q = port(b, kindB, swing ? via : a), bend = Math.min(Math.max(Math.hypot(q.at.x - p.at.x, q.at.y - p.at.y) * 0.42, 14), 150);
    const reach = (o: typeof p) => (swing ? Math.hypot(via.x - o.at.x, via.y - o.at.y) * 0.95 : bend);
    return { p, q, c1: { x: p.at.x + p.way.x * reach(p), y: p.at.y + p.way.y * reach(p) }, c2: { x: q.at.x + q.way.x * reach(q), y: q.at.y + q.way.y * reach(q) } };
  };
  const at = ({ p, q, c1, c2 }: ReturnType<typeof bent>, t: number): Spot => { const u = 1 - t, [k0, k1, k2, k3] = [u ** 3, 3 * u * u * t, 3 * u * t * t, t ** 3]; return { x: k0 * p.at.x + k1 * c1.x + k2 * c2.x + k3 * q.at.x, y: k0 * p.at.y + k1 * c1.y + k2 * c2.y + k3 * q.at.y }; };
  const blocked = (way: ReturnType<typeof bent>) => { let hits = 0; for (let i = 1; i < 14 && near.length; i++) { const s = at(way, i / 14); for (const o of near) if (Math.abs(s.x - o.x) < o.w / 2 && Math.abs(s.y - o.y) < o.h / 2 + 4) hits++; } return hits; };
  let way = bent(0);
  if (near.length) {
    let least = blocked(way);
    for (const swing of SWINGS.slice(1)) { if (!least) break; const other = bent(swing), hits = blocked(other); if (hits < least) [way, least] = [other, hits]; }
  }
  const { p, q, c1, c2 } = way, run = { x: q.at.x + c2.x - c1.x - p.at.x, y: q.at.y + c2.y - c1.y - p.at.y };
  const ring = ({ at: s, way: w }: typeof p) => `M${n(s.x)} ${n(s.y)}L${n(s.x + w.x * RING)} ${n(s.y + w.y * RING)}`;
  return {
    d: `M${n(p.at.x)} ${n(p.at.y)}C${n(c1.x)} ${n(c1.y)} ${n(c2.x)} ${n(c2.y)} ${n(q.at.x)} ${n(q.at.y)}`,
    ends: [ring(p), ring(q)], mid: at(way, 0.5), turn: n((Math.atan2(run.y, run.x) * 180) / Math.PI),
  };
}
/** A label with an arrow that shows which way it reads, however the pipe runs. */
export const signpost = (label: string, turn: number) => (Math.abs(turn) > 135 ? `← ${label}` : `${label} ${turn >= 45 ? '↓' : turn <= -45 ? '↑' : '→'}`);
/** In groups, the frame already says what belongs together. */
export const drawn = (b: Board) => (b.look === 'groups' ? b.bonds.filter((x) => { const [p, q] = [x.from, x.to].map((id) => b.things.find((t) => t.id === id)!); return x.means !== 'has' || !p!.in || p!.in !== q!.in; }) : b.bonds);
/** What a pipe between these two should go around. */
export const between = (b: Board, flat: Record<string, Place>, from: string, to: string) => b.things.filter((t) => t.kind !== 'frame' && t.id !== from && t.id !== to).map((t) => flat[t.id] ?? b.flat[t.id]!);
