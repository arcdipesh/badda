import { useEffect, useRef } from 'preact/hooks';
import { brush, place } from './refine';

export type Brush = 'erase' | 'back';
interface Props {
  photo: ImageData;
  solid: Uint8ClampedArray;
  colour: [number, number, number] | null;
  brush: Brush;
  /** Across, in pixels on the screen. */
  wide: number;
  label: string;
  onDone: (solid: Uint8ClampedArray) => void;
}

/** Rubbing over the photo takes parts away or brings them back. The whole photo shows faintly behind, so that what is missing can be found. */
export function Paint({ photo, solid, colour, brush: kind, wide, label, onDone }: Props) {
  const front = useRef<HTMLCanvasElement>(null), behind = useRef<HTMLCanvasElement>(null), ring = useRef<HTMLSpanElement>(null);
  const stroke = useRef<{ solid: Uint8ClampedArray; at: [number, number]; id: number } | null>(null);

  useEffect(() => {
    const canvas = behind.current!;
    [canvas.width, canvas.height] = [photo.width, photo.height];
    canvas.getContext('2d')!.putImageData(photo, 0, 0);
  }, [photo]);
  useEffect(() => {
    const canvas = front.current!;
    [canvas.width, canvas.height] = [photo.width, photo.height];
    canvas.getContext('2d')!.putImageData(new ImageData(place(photo, solid, colour), photo.width, photo.height), 0, 0);
  }, [photo, solid, colour?.join()]);

  /** Only the box under the brush is drawn again, so it keeps up on a phone. */
  function rub(to: [number, number]) {
    const now = stroke.current!, box = brush(now.solid, photo.width, photo.height, now.at, to, (wide / 2) * scale(), kind === 'back');
    now.at = to;
    if (!box) return;
    const part = new ImageData(box.width, box.height), some = new Uint8ClampedArray(box.width * box.height);
    for (let y = 0; y < box.height; y++) {
      const from = (box.top + y) * photo.width + box.left;
      part.data.set(photo.data.subarray(from * 4, (from + box.width) * 4), y * box.width * 4);
      some.set(now.solid.subarray(from, from + box.width), y * box.width);
    }
    front.current!.getContext('2d')!.putImageData(new ImageData(place(part, some, colour), box.width, box.height), box.left, box.top);
  }
  const scale = () => photo.width / front.current!.getBoundingClientRect().width;
  const spot = (e: PointerEvent): [number, number] => { const box = front.current!.getBoundingClientRect(); return [(e.clientX - box.left) * scale(), (e.clientY - box.top) * scale()]; };
  function follow(e: PointerEvent) {
    const box = front.current!.getBoundingClientRect(), dot = ring.current!;
    dot.style.transform = `translate(${e.clientX - box.left}px, ${e.clientY - box.top}px) translate(-50%, -50%)`;
    dot.style.opacity = '1';
  }
  const end = () => { if (stroke.current) { const { solid: next } = stroke.current; stroke.current = null; onDone(next); } };
  return (
    <div
      class="paint" role="img" aria-label={label}
      onPointerDown={(e) => {
        if (e.button || stroke.current) return;
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        stroke.current = { solid: new Uint8ClampedArray(solid), at: spot(e), id: e.pointerId };
        follow(e);
        rub(stroke.current.at);
      }}
      onPointerMove={(e) => { follow(e); if (stroke.current?.id === e.pointerId) rub(spot(e)); }}
      onPointerUp={end} onPointerCancel={end} onPointerLeave={() => { if (!stroke.current) ring.current!.style.opacity = '0'; }}
    >
      <canvas class="ghost" ref={behind} />
      <canvas ref={front} />
      <span class="ring" ref={ring} style={{ width: `${wide}px`, height: `${wide}px` }} />
    </div>
  );
}
