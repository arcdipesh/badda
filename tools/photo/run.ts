import { openPhoto, type EngineRunner, type ImageFormat, type Result } from '@badda/core';

export class UnreadablePhoto extends Error {}
export class TooSmallTarget extends Error {}

export interface PhotoOptions {
  format: ImageFormat;
  /** No limit when missing. */
  maxBytes?: number;
  /** With both, the photo is cropped around its centre to fill the exact size. */
  width?: number;
  height?: number;
  /** Degrees to the right: 90, 180 or 270. Turned first, so the width and height are those of the turned photo. */
  turn?: number;
}
export type Processed = Result<Blob> & { width: number; height: number };

/** Long side to try when only a size limit is given. The first that fits at decent quality wins. */
const SIDES = [2560, 1920, 1440, 1080, 720, 480, 320];
const MIN_QUALITY = 45;
const MAX_QUALITY = 92;
/** iPhones refuse a canvas above about 16.7 million pixels. */
const MAX_PIXELS = 16_000_000;

export async function processPhoto(file: Blob, options: PhotoOptions, engines: EngineRunner, signal?: AbortSignal): Promise<Processed> {
  const flat = await openPhoto(file, engines, signal).catch(() => {
    throw new UnreadablePhoto();
  }), photo = options.turn ? await turned(flat, options.turn) : flat;
  try {
    const { format, maxBytes = Infinity } = options;
    for (const [width, height] of sizes(photo, options)) {
      const image = draw(photo, width, height, format);
      const encode = (quality: number) => engines.run('image-codec', { image, format, quality }, signal);
      const done = (result: Result<Blob>): Processed => ({ ...result, width, height });

      if (maxBytes === Infinity) return done(await encode(MAX_QUALITY));
      let best = await encode(MIN_QUALITY);
      if (best.value.size > maxBytes) continue;
      if (format === 'image/png') return done(best);
      // Find the best quality that still fits.
      let low = MIN_QUALITY, high = MAX_QUALITY + 1;
      while (high - low > 4) {
        const middle = (low + high) >> 1;
        const attempt = await encode(middle);
        if (attempt.value.size <= maxBytes) [best, low] = [attempt, middle];
        else high = middle;
      }
      return done(best);
    }
    throw new TooSmallTarget();
  } finally {
    photo.close();
  }
}

async function turned(photo: ImageBitmap, turn: number): Promise<ImageBitmap> {
  // Big photos are reduced here already, for the phones that refuse a large canvas.
  const side = turn % 180 !== 0, scale = Math.min(1, Math.sqrt(MAX_PIXELS / (photo.width * photo.height))), w = Math.round(photo.width * scale), h = Math.round(photo.height * scale);
  const canvas = document.createElement('canvas'), paper = canvas.getContext('2d')!;
  [canvas.width, canvas.height] = side ? [h, w] : [w, h];
  paper.translate(canvas.width / 2, canvas.height / 2);
  paper.rotate((turn * Math.PI) / 180);
  paper.drawImage(photo, -w / 2, -h / 2, w, h);
  photo.close();
  return createImageBitmap(canvas);
}

function sizes(photo: ImageBitmap, { width, height, maxBytes }: PhotoOptions): [number, number][] {
  const ratio = photo.width / photo.height;
  if (width || height) return [[width ?? Math.max(1, Math.round(height! * ratio)), height ?? Math.max(1, Math.round(width! / ratio))]];
  const longest = Math.max(photo.width, photo.height);
  const scale = Math.min(1, Math.sqrt(MAX_PIXELS / (photo.width * photo.height)));
  const at = (k: number): [number, number] => [Math.max(1, Math.round(photo.width * k)), Math.max(1, Math.round(photo.height * k))];
  if (!maxBytes) return [at(scale)];
  return [...new Set(SIDES.map((s) => Math.min(s, longest)))].map((side) => at(side / longest));
}

function draw(photo: ImageBitmap, width: number, height: number, format: ImageFormat): ImageData {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const paper = canvas.getContext('2d', { willReadFrequently: true })!;
  if (format === 'image/jpeg') {
    // JPEG has no transparency, so see-through photos get a white background.
    paper.fillStyle = '#fff';
    paper.fillRect(0, 0, width, height);
  }
  paper.imageSmoothingQuality = 'high';
  const scale = Math.max(width / photo.width, height / photo.height);
  const w = photo.width * scale, h = photo.height * scale;
  paper.drawImage(photo, (width - w) / 2, (height - h) / 2, w, h);
  return paper.getImageData(0, 0, width, height);
}
