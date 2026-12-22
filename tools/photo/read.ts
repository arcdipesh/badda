import { plainDigits, type CleanQuery, type Slots } from '@badda/core';

const FORMATS: Record<string, string> = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };

/** "photo 300x400 100kb jpg": pixels, a size limit in KB and the format to save as. */
export function readPhoto({ raw, tokens }: CleanQuery): Slots {
  const at = tokens.findIndex((w, i) => i > 0 && (w === 'kb' || w === 'mb') && Number(tokens[i - 1]) > 0);
  const pixels = /(\d{2,5})\s*[x×*]\s*(\d{2,5})/i.exec(plainDigits(raw));
  const slots: Slots = {};
  if (at > 0) slots.kb = Math.round(Number(tokens[at - 1]) * (tokens[at] === 'mb' ? 1024 : 1));
  if (pixels) [slots.width, slots.height] = [Number(pixels[1]), Number(pixels[2])];
  // In "png lai jpg" the last one is the target.
  const format = tokens.filter((w) => w in FORMATS).at(-1);
  if (format) slots.format = FORMATS[format];
  return slots;
}

/** "photo 300x400 png" says what to do in values, not words. */
export function claimPhoto(query: CleanQuery): number {
  const { kb, width, format } = readPhoto(query);
  return query.tokens.includes('photo') && !query.tokens.includes('pdf') && (kb || width || format) ? 0.85 : 0;
}
