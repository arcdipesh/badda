import type { EngineRunner, Result } from '@badda/core';

export class UnreadablePhoto extends Error {}
export class TooSmallTarget extends Error {}

export type Compressed = Result<Blob> & { width: number; height: number };

/** Long side to try, in order. The first one that fits the limit at decent quality wins. */
const SIDES = [2560, 1920, 1440, 1080, 720, 480, 320];
const MIN_QUALITY = 45;
const MAX_QUALITY = 92;

export async function compress(file: Blob, maxBytes: number, engines: EngineRunner, signal?: AbortSignal): Promise<Compressed> {
  const photo = await createImageBitmap(file).catch(() => {
    throw new UnreadablePhoto();
  });
  try {
    const longest = Math.max(photo.width, photo.height);
    const sides = [...new Set(SIDES.map((s) => Math.min(s, longest)))];
    for (const side of sides) {
      const image = draw(photo, side / longest);
      const encode = (quality: number) => engines.run('image-codec', { image, quality }, signal);

      let best = await encode(MIN_QUALITY);
      if (best.value.size > maxBytes) continue;
      // Find the best quality that still fits.
      let low = MIN_QUALITY, high = MAX_QUALITY + 1;
      while (high - low > 4) {
        const middle = (low + high) >> 1;
        const attempt = await encode(middle);
        if (attempt.value.size <= maxBytes) [best, low] = [attempt, middle];
        else high = middle;
      }
      return { ...best, width: image.width, height: image.height };
    }
    throw new TooSmallTarget();
  } finally {
    photo.close();
  }
}

function draw(photo: ImageBitmap, scale: number): ImageData {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(photo.width * scale));
  canvas.height = Math.max(1, Math.round(photo.height * scale));
  const paper = canvas.getContext('2d', { willReadFrequently: true })!;
  // JPEG has no transparency, so see-through PNGs get a white background.
  paper.fillStyle = '#fff';
  paper.fillRect(0, 0, canvas.width, canvas.height);
  paper.imageSmoothingQuality = 'high';
  paper.drawImage(photo, 0, 0, canvas.width, canvas.height);
  return paper.getImageData(0, 0, canvas.width, canvas.height);
}
