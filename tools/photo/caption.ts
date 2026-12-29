import type { Size } from './edit';

/** The name and the date, as forms ask for them. */
export interface Caption {
  name: string;
  date: string;
  /** Letters on the photo itself, not on a white strip. */
  over: boolean;
  /** 50 to 200, in percent. */
  size: number;
}
export const BLANK: Caption = { name: '', date: '', over: false, size: 100 };
export const linesOf = (c: Caption | null) => (c ? [c.name, c.date].map((l) => l.trim()).filter(Boolean) : []);

const SHARE = 0.062, ROOM = 0.92, LINE = 1.28;
/** Sizes that fit: long names get smaller letters, and the strip never takes more than two fifths of the photo. */
export function measure(lines: string[], size: number, out: Size, wide: (line: string, px: number) => number) {
  const wanted = Math.min(out.height * SHARE, out.width * 0.1) * (size / 100), widest = Math.max(1, ...lines.map((l) => wide(l, 100)));
  const px = Math.max(1, Math.min(wanted, ((out.width * ROOM) / widest) * 100, (out.height * 0.4) / (lines.length * LINE + 0.4)));
  return { px, strip: Math.round(px * (lines.length * LINE + 0.4)) };
}

/** Writes it at the bottom of the finished picture, so that its size stays what was asked for. */
export function write(pen: CanvasRenderingContext2D, out: Size, caption: Caption, font: string) {
  const lines = linesOf(caption);
  if (!lines.length) return;
  const { px, strip } = measure(lines, caption.size, out, (line, at) => { pen.font = `600 ${at}px ${font}`; return pen.measureText(line).width; });
  pen.save();
  pen.font = `600 ${px}px ${font}`;
  [pen.textAlign, pen.textBaseline, pen.lineJoin] = ['center', 'middle', 'round'];
  if (!caption.over) {
    pen.fillStyle = '#fff';
    pen.fillRect(0, out.height - strip, out.width, strip);
  }
  lines.forEach((line, i) => {
    const y = out.height - strip + px * (0.2 + LINE * (i + 0.5)) + px * 0.06;
    if (caption.over) {
      [pen.strokeStyle, pen.lineWidth] = ['rgb(0 0 0 / .75)', px * 0.2];
      pen.strokeText(line, out.width / 2, y);
    }
    pen.fillStyle = caption.over ? '#fff' : '#111';
    pen.fillText(line, out.width / 2, y);
  });
  pen.restore();
}
