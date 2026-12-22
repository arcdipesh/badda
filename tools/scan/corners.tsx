import { useSignal } from '@preact/signals';
import type { Signal } from '@preact/signals';
import { useRef } from 'preact/hooks';
import type { Corner, Lang, Localized } from '@badda/core';

const NAMES: Localized[] = [
  { en: 'Top left corner', ne: 'माथि बायाँ कुना' }, { en: 'Top right corner', ne: 'माथि दायाँ कुना' },
  { en: 'Bottom right corner', ne: 'तल दायाँ कुना' }, { en: 'Bottom left corner', ne: 'तल बायाँ कुना' },
];
const ZOOM = 3;
const LENS = 116;

/** The photo with four corners to drag, or to move with the arrow keys. */
export function Corners({ url, width, height, corners, lang }: { url: string; width: number; height: number; corners: Signal<Corner[]>; lang: Lang }) {
  const held = useSignal<number | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const grip = useRef({ x: 0, y: 0 });

  const move = (index: number, x: number, y: number) => {
    const limit = (v: number) => Math.min(1, Math.max(0, v));
    corners.value = corners.value.map((c, i) => (i === index ? { x: limit(x), y: limit(y) } : c));
  };
  const spot = (e: PointerEvent) => {
    const { left, top, width: w, height: h } = box.current!.getBoundingClientRect();
    return { x: (e.clientX - left) / w, y: (e.clientY - top) / h };
  };
  const target = held.value === null ? null : corners.value[held.value]!;
  const shown = box.current?.getBoundingClientRect();
  return (
    <div class="corners" ref={box} style={{ aspectRatio: `${width} / ${height}`, maxWidth: `calc(62vh * ${width / height})` }}>
      <img src={url} alt="" draggable={false} />
      <svg viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden="true">
        {['edge', 'line'].map((c) => <polygon key={c} class={c} points={corners.value.map((p) => `${p.x},${p.y}`).join(' ')} />)}
      </svg>
      {corners.value.map((corner, i) => (
        <button
          key={i} type="button" class="corner" aria-label={NAMES[i]![lang]} style={{ left: `${corner.x * 100}%`, top: `${corner.y * 100}%` }}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            const at = spot(e);
            grip.current = { x: corner.x - at.x, y: corner.y - at.y };
            held.value = i;
          }}
          onPointerMove={(e) => {
            if (held.value !== i) return;
            const at = spot(e);
            move(i, at.x + grip.current.x, at.y + grip.current.y);
          }}
          onLostPointerCapture={() => (held.value = null)}
          onKeyDown={(e) => {
            const step = e.shiftKey ? 0.02 : 0.004;
            const by = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
            if (!by) return;
            e.preventDefault();
            move(i, corner.x + by[0]!, corner.y + by[1]!);
          }}
        />
      ))}
      {/* The finger covers the corner, so show it enlarged on the far side. */}
      {target && shown && (
        <div
          class="lens" aria-hidden="true"
          style={{
            [target.x < 0.5 ? 'right' : 'left']: '8px',
            backgroundImage: `url(${url})`, backgroundSize: `${shown.width * ZOOM}px ${shown.height * ZOOM}px`,
            backgroundPosition: `${LENS / 2 - target.x * shown.width * ZOOM}px ${LENS / 2 - target.y * shown.height * ZOOM}px`,
          }}
        />
      )}
    </div>
  );
}
