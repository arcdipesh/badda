/** Draws the letter on A4 pages. The browser shapes the Nepali letters, which PDF writers get wrong, and the pages go into the PDF as pictures. */
import type { Lang } from '@badda/core';
import { numbered, type Letter } from './letters';

/** 200 dots an inch. */
export const PAGE = { width: 1654, height: 2339 }, POINTS: [number, number] = [595.28, 841.89];
const EDGE = 190, SIZE = 36, LINE = 1.62;

type Piece = { text: string; align?: 'left' | 'right' | 'center'; bold?: boolean; first?: number; gap?: number; from?: number; /** Stays on one page with the pieces after it. */ hold?: number };
function pieces(l: Letter, lang: Lang): Piece[] {
  const half = PAGE.width / 2 + 60;
  return [
    { text: l.date, align: 'right', gap: 1 }, ...l.to.map((text, i): Piece => ({ text, gap: i === l.to.length - 1 ? 1 : 0 })), { text: l.subject, align: 'center', bold: true, gap: 1 }, { text: l.greeting, gap: 0.3 },
    ...l.body.map((text, i): Piece => ({ text, first: 90, gap: i === l.body.length - 1 ? 1.3 : 0.5 })), ...l.sign.map((text, i): Piece => ({ text, from: half, bold: !i, gap: i === l.sign.length - 1 ? 1 : 0.15, hold: l.sign.length - i })),
    ...(l.attached.length ? [{ text: lang === 'ne' ? 'संलग्न कागजात:' : 'Attached:', bold: true, hold: 2 }, ...l.attached.map((a, i): Piece => ({ text: `${numbered(i, lang)}. ${a}` }))] : []),
  ];
}

export function paint(l: Letter, lang: Lang, font: string): HTMLCanvasElement[] {
  const pages: HTMLCanvasElement[] = [];
  let c!: CanvasRenderingContext2D, y = 0;
  const turn = () => {
    const page = document.createElement('canvas');
    [page.width, page.height] = [PAGE.width, PAGE.height];
    c = page.getContext('2d')!;
    c.fillStyle = '#fff';
    c.fillRect(0, 0, page.width, page.height);
    c.fillStyle = '#111';
    c.textBaseline = 'alphabetic';
    pages.push(page);
    y = EDGE;
  };
  turn();
  const step = SIZE * LINE;
  for (const p of pieces(l, lang)) {
    c.font = `${p.bold ? 600 : 400} ${SIZE}px ${font}`;
    const left = p.from ?? EDGE, room = PAGE.width - EDGE - left, lines: string[] = [];
    let now = '';
    for (const word of p.text.split(/\s+/)) {
      const next = now ? `${now} ${word}` : word, wide = room - (lines.length ? 0 : p.first ?? 0);
      if (now && c.measureText(next).width > wide) { lines.push(now); now = word; } else now = next;
    }
    lines.push(now);
    if (y + step * Math.max(p.hold ?? 1, 1) > PAGE.height - EDGE) { turn(); c.font = `${p.bold ? 600 : 400} ${SIZE}px ${font}`; }
    lines.forEach((line, i) => {
      if (y + step > PAGE.height - EDGE) { turn(); c.font = `${p.bold ? 600 : 400} ${SIZE}px ${font}`; }
      y += step;
      const wide = c.measureText(line).width, x = p.align === 'right' ? PAGE.width - EDGE - wide : p.align === 'center' ? (PAGE.width - wide) / 2 : left + (i ? 0 : p.first ?? 0);
      c.fillText(line, x, y);
    });
    y += step * (p.gap ?? 0);
  }
  return pages;
}
