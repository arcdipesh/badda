import { useRef } from 'preact/hooks';
import type { Lang, Localized } from '@badda/core';
import { pull, slide, type Rect } from './edit';

const NAMES: Localized[] = [
  { en: 'Top left corner', ne: 'माथि बायाँ कुना' }, { en: 'Top right corner', ne: 'माथि दायाँ कुना' },
  { en: 'Bottom right corner', ne: 'तल दायाँ कुना' }, { en: 'Bottom left corner', ne: 'तल बायाँ कुना' },
];
const MOVE: Localized = { en: 'Part to keep', ne: 'राख्ने भाग' };
const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

/** The frame over the photo: drag a corner to change it, or the middle to move it. Arrow keys do the same. */
export function Frame({ rect, shape, lang, onMove, onEnd }: { rect: Rect; shape: number | null; lang: Lang; onMove: (r: Rect) => void; onEnd: () => void }) {
  const area = useRef<HTMLDivElement>(null);
  const from = useRef<{ x: number; y: number; rect: Rect; corner: number | null } | null>(null);
  /** `corner` is null for the middle. */
  const moved = (r: Rect, corner: number | null, dx: number, dy: number) => {
    if (corner === null) return slide(r, dx, dy);
    return pull(r, corner, (corner === 1 || corner === 2 ? r.x + r.w : r.x) + dx, (corner >= 2 ? r.y + r.h : r.y) + dy, shape);
  };
  const handle = (corner: number | null) => ({
    onPointerDown: (e: PointerEvent) => {
      if (e.button) return;
      (e.currentTarget as Element).setPointerCapture(e.pointerId);
      from.current = { x: e.clientX, y: e.clientY, rect, corner };
    },
    onPointerMove: (e: PointerEvent) => {
      const start = from.current, box = area.current!.getBoundingClientRect();
      if (start && start.corner === corner) onMove(moved(start.rect, corner, (e.clientX - start.x) / box.width, (e.clientY - start.y) / box.height));
    },
    onPointerUp: () => { if (from.current) { from.current = null; onEnd(); } },
    onPointerCancel: () => { if (from.current) { from.current = null; onEnd(); } },
    onKeyDown: (e: KeyboardEvent) => {
      const arrow = ARROWS[e.key];
      if (!arrow) return;
      e.preventDefault();
      const step = e.shiftKey ? 0.05 : 0.01;
      onMove(moved(rect, corner, arrow[0] * step, arrow[1] * step));
      onEnd();
    },
  });
  const pc = (v: number) => `${v * 100}%`;
  return (
    <div class="frame" ref={area}>
      <span class="shade"><i style={{ left: pc(rect.x), top: pc(rect.y), width: pc(rect.w), height: pc(rect.h) }} /></span>
      <button type="button" class="kept" aria-label={MOVE[lang]} style={{ left: pc(rect.x), top: pc(rect.y), width: pc(rect.w), height: pc(rect.h) }} {...handle(null)} />
      {NAMES.map((name, i) => (
        <button key={i} type="button" class="corner" aria-label={name[lang]} style={{ left: pc(i === 1 || i === 2 ? rect.x + rect.w : rect.x), top: pc(i >= 2 ? rect.y + rect.h : rect.y) }} {...handle(i)} />
      ))}
    </div>
  );
}
