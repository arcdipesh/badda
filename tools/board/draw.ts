/** Paints the whole board on a canvas, for saving it as a picture. */
import type { Localized, Lang } from '@badda/core';
import { thing, type Board, type Meaning, type Thing, type Tint } from './graph';
import { bounds } from './layout';
import { between, drawn, pipe, signpost } from './pipe';

const EDGE = 40, MOST = 5000;

export async function draw(b: Board, from: HTMLElement, pictures: Record<string, string>, means: Partial<Record<Meaning, Localized>>, lang: Lang): Promise<Blob> {
  const body = getComputedStyle(from).fontFamily, probe = from.appendChild(document.createElement('i')), known = new Map<string, string>();
  /** The colour as the screen has it now, light or dark. */
  const colour = (name: string) => {
    if (!known.has(name)) { probe.style.color = `var(--${name})`; known.set(name, getComputedStyle(probe).color); }
    return known.get(name)!;
  };
  const area = bounds(Object.values(b.flat)), w = area.right - area.left + EDGE * 2, h = area.bottom - area.top + EDGE * 2, scale = Math.min(2, MOST / w, MOST / h);
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [Math.round(w * scale), Math.round(h * scale)];
  const c = canvas.getContext('2d')!;
  c.fillStyle = colour('card');
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.scale(scale, scale);
  c.translate(EDGE - area.left, EDGE - area.top);
  c.textBaseline = 'middle';

  const tint = (t: Tint = 'plain') => (t === 'plain' ? [colour('plain'), colour('edge')] : [colour(t), colour(`${t}-strong`)]) as [string, string];
  /** Words that fit a width, line by line. */
  const wrap = (text: string, room: number) => text.split('\n').flatMap((part) => {
    const out: string[] = [];
    let now = '';
    for (const word of part.split(/\s+/)) {
      const next = now ? `${now} ${word}` : word;
      if (now && c.measureText(next).width > room) { out.push(now); now = word; } else now = next;
    }
    return [...out, now];
  });
  const round = (x: number, y: number, wide: number, high: number, r: number) => { c.beginPath(); c.roundRect(x, y, wide, high, r); };
  const words = (t: Thing) => {
    const p = b.flat[t.id]!, facts = t.kind === 'card' ? Object.entries(t.facts ?? {}) : [], room = t.kind === 'bubble' ? p.w / 1.24 : t.kind === 'choice' ? p.w / 1.6 : p.w - 28;
    c.fillStyle = colour('ink');
    c.font = `600 20px ${body}`;
    const main = wrap(t.text, room);
    c.font = `400 17px ${body}`;
    const more = facts.flatMap(([k, v]) => wrap(`${k}: ${v}`, room));
    let y = p.y - (main.length * 26 + more.length * 24) / 2 + 13;
    c.textAlign = t.kind === 'card' ? 'left' : 'center';
    const x = t.kind === 'card' ? p.x - p.w / 2 + 16 : p.x;
    c.font = `600 20px ${body}`;
    for (const l of main) { c.fillText(l, x, y); y += 26; }
    c.font = `400 17px ${body}`;
    for (const l of more) { c.fillText(l, x, y); y += 24; }
  };

  for (const t of b.things) {
    if (t.kind !== 'frame') continue;
    const p = b.flat[t.id]!, [soft, strong] = tint(t.tint);
    round(p.x - p.w / 2, p.y - p.h / 2, p.w, p.h, 26);
    c.globalAlpha = 0.5; c.fillStyle = soft; c.fill();
    c.globalAlpha = 1; c.strokeStyle = strong; c.lineWidth = 1.5; c.stroke();
    c.fillStyle = colour('ink'); c.textAlign = 'left'; c.font = `600 21px ${body}`;
    c.fillText(t.text, p.x - p.w / 2 + 20, p.y - p.h / 2 + 26, p.w - 40);
  }
  for (const x of drawn(b)) {
    const [p, q] = [thing(b, x.from)!, thing(b, x.to)!], tube = pipe(b.flat[p.id]!, p.kind, b.flat[q.id]!, q.kind, between(b, b.flat, p.id, q.id)), way = new Path2D(tube.d);
    c.lineCap = 'butt';
    c.strokeStyle = colour('pipe-wall'); c.lineWidth = 14; c.stroke(way);
    c.strokeStyle = colour('pipe'); c.lineWidth = 10; c.stroke(way);
    c.strokeStyle = colour('pipe-shine'); c.lineWidth = 3; c.stroke(way);
    c.strokeStyle = colour('pipe-wall'); c.lineWidth = 22;
    for (const end of tube.ends) c.stroke(new Path2D(end));
    if (x.means === 'with' || x.means === 'has') continue;
    const label = means[x.means]?.[lang];
    c.save();
    c.translate(tube.mid.x, tube.mid.y);
    if (label) {
      c.font = `600 16px ${body}`; c.textAlign = 'center';
      const full = signpost(label, tube.turn), wide = c.measureText(full).width + 20;
      round(-wide / 2, -14, wide, 28, 14); c.fillStyle = colour('card'); c.fill(); c.strokeStyle = colour('pipe-wall'); c.lineWidth = 1.5; c.stroke();
      c.fillStyle = colour('ink'); c.fillText(full, 0, 1);
    } else { c.rotate((tube.turn * Math.PI) / 180); c.beginPath(); c.moveTo(-6, -7); c.lineTo(5, 0); c.lineTo(-6, 7); c.strokeStyle = colour('ink'); c.lineWidth = 3; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke(); }
    c.restore();
  }
  for (const t of b.things) {
    if (t.kind === 'frame') continue;
    const p = b.flat[t.id]!, [soft, strong] = tint(t.tint), left = p.x - p.w / 2, top = p.y - p.h / 2;
    if (t.kind === 'picture') {
      const photo = new Image();
      photo.src = pictures[t.picture ?? ''] ?? '';
      await photo.decode().catch(() => {});
      round(left, top, p.w, p.h, 16);
      c.save(); c.clip();
      if (photo.naturalWidth) { const s = Math.max(p.w / photo.naturalWidth, p.h / photo.naturalHeight); c.drawImage(photo, p.x - (photo.naturalWidth * s) / 2, p.y - (photo.naturalHeight * s) / 2, photo.naturalWidth * s, photo.naturalHeight * s); }
      c.restore(); c.strokeStyle = colour('edge'); c.lineWidth = 1.5; c.stroke();
      continue;
    }
    c.beginPath();
    if (t.kind === 'bubble') c.ellipse(p.x, p.y, p.w / 2, p.h / 2, 0, 0, Math.PI * 2);
    else if (t.kind === 'choice') { c.moveTo(p.x, top); c.lineTo(left + p.w, p.y); c.lineTo(p.x, top + p.h); c.lineTo(left, p.y); c.closePath(); }
    else c.roundRect(left, top, p.w, p.h, t.kind === 'card' ? 12 : 18);
    c.fillStyle = t.kind === 'card' && !t.tint ? colour('card') : soft; c.fill();
    if (t.kind === 'bubble') {
      const glass = c.createRadialGradient(p.x - p.w * 0.18, p.y - p.h * 0.3, 0, p.x - p.w * 0.18, p.y - p.h * 0.3, p.w * 0.42);
      glass.addColorStop(0, colour('shine')); glass.addColorStop(1, 'rgba(255, 255, 255, 0)');
      c.fillStyle = glass; c.fill();
    }
    c.strokeStyle = strong; c.lineWidth = 1.5; c.stroke();
    words(t);
  }
  probe.remove();
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('no picture'))), 'image/png'));
}
