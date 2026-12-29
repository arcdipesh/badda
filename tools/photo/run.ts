import type { EngineRunner, ImageFormat, Result } from '@badda/core';
import { linesOf, write } from './caption';
import { adjust, place, turned, type Edit, type Size } from './edit';

export class TooSmallTarget extends Error {}

export interface PhotoOptions {
  format: ImageFormat;
  /** No limit when missing. */
  maxBytes?: number;
  /** With both, the kept part is cropped around its centre to fill the exact size. */
  width?: number;
  height?: number;
  edit: Edit;
  /** For the name and the date. */
  font: string;
}
export type Processed = Result<Blob> & Size;

/** Long side to try when only a size limit is given. The first that fits at decent quality wins. */
const SIDES = [2560, 1920, 1440, 1080, 720, 480, 320];
const MIN_QUALITY = 45;
const MAX_QUALITY = 92;
/** iPhones refuse a canvas above about 16.7 million pixels. */
const MAX_PIXELS = 16_000_000;

export async function processPhoto(photo: ImageBitmap, options: PhotoOptions, engines: EngineRunner, signal?: AbortSignal): Promise<Processed> {
  const { format, maxBytes = Infinity, edit, font } = options;
  for (const [width, height] of sizes(photo, options)) {
    const plain = draw(photo, edit, { width, height }, format === 'image/jpeg');
    adjust(plain.data, width, height, edit);
    const image = named(plain, edit, font);
    const encode = (quality: number) => engines.run('image-codec', { image, format, quality }, signal);
    const done = (result: Result<Blob>): Processed => ({ ...result, width, height });

    if (maxBytes === Infinity) return done(await encode(MAX_QUALITY));
    let best = await encode(MIN_QUALITY);
    signal?.throwIfAborted();
    if (best.value.size > maxBytes) continue;
    if (format === 'image/png') return done(best);
    // Find the best quality that still fits.
    let low = MIN_QUALITY, high = MAX_QUALITY + 1;
    while (high - low > 4) {
      const middle = (low + high) >> 1;
      const attempt = await encode(middle);
      signal?.throwIfAborted();
      if (attempt.value.size <= maxBytes) [best, low] = [attempt, middle];
      else high = middle;
    }
    return done(best);
  }
  throw new TooSmallTarget();
}

/** The picture with the name and the date on it. */
function named(image: ImageData, { caption }: Edit, font: string): ImageData {
  if (!caption || !linesOf(caption).length) return image;
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [image.width, image.height];
  const pen = canvas.getContext('2d', { willReadFrequently: true })!;
  pen.putImageData(image, 0, 0);
  write(pen, image, caption, font);
  return pen.getImageData(0, 0, image.width, image.height);
}

/** The kept part of the photo, in its own pixels. */
export function keptSize(photo: Size, { turn, crop }: Edit): Size {
  const frame = turned(photo, turn);
  return { width: Math.max(1, Math.round(frame.width * crop.w)), height: Math.max(1, Math.round(frame.height * crop.h)) };
}

function sizes(photo: Size, { width, height, maxBytes, edit }: PhotoOptions): [number, number][] {
  const kept = keptSize(photo, edit), ratio = kept.width / kept.height;
  if (width || height) return [[width ?? Math.max(1, Math.round(height! * ratio)), height ?? Math.max(1, Math.round(width! / ratio))]];
  const longest = Math.max(kept.width, kept.height);
  const scale = Math.min(1, Math.sqrt(MAX_PIXELS / (kept.width * kept.height)));
  const at = (k: number): [number, number] => [Math.max(1, Math.round(kept.width * k)), Math.max(1, Math.round(kept.height * k))];
  if (!maxBytes) return [at(scale)];
  return [...new Set(SIDES.map((s) => Math.min(s, longest)))].map((side) => at(side / longest));
}

/** The photo turned, cropped and resized. Light and colour come after this. `paper` puts white behind see-through photos, which JPG cannot hold. */
export function draw(photo: ImageBitmap, edit: Edit, out: Size, paper: boolean): ImageData {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [out.width, out.height];
  const pen = canvas.getContext('2d', { willReadFrequently: true })!;
  if (paper) {
    pen.fillStyle = '#fff';
    pen.fillRect(0, 0, out.width, out.height);
  }
  pen.imageSmoothingQuality = 'high';
  place(pen, photo, edit, out);
  pen.drawImage(photo, -photo.width / 2, -photo.height / 2);
  return pen.getImageData(0, 0, out.width, out.height);
}
