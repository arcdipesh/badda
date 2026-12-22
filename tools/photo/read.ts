import { plainDigits, type CleanQuery, type Slots } from '@badda/core';

const FORMATS: Record<string, string> = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };

/** 35 by 45 mm at 300 dots an inch. */
export const PASSPORT = { width: 413, height: 531 };
const TURN = /(?<![\p{L}\p{M}])(rotate|turn(?!.*\b(?:into|background|bg|white|blue|black|gr[ae]y|colou?r)\b)|ghuma\p{L}*|घुमा[\p{L}\p{M}]*)(?![\p{L}\p{M}])/iu, LEFT = /left|baya|debre|बायाँ|देब्रे/i, OVER = /180|upside|ulto|ultai|उल्टो/i;

/** "photo 300x400 100kb jpg": pixels, a size limit in KB and the format to save as. */
export function readPhoto({ raw, tokens }: CleanQuery): Slots {
  const at = tokens.findIndex((w, i) => i > 0 && (w === 'kb' || w === 'mb') && Number(tokens[i - 1]) > 0);
  const pixels = /(\d{2,5})\s*[x×*]\s*(\d{2,5})/i.exec(plainDigits(raw));
  const slots: Slots = {};
  if (at > 0) slots.kb = Math.round(Number(tokens[at - 1]) * (tokens[at] === 'mb' ? 1024 : 1));
  if (/passport[\s-]*(size|साइज)|पासपोर्ट\s*साइज/i.test(raw)) Object.assign(slots, PASSPORT);
  if (TURN.test(raw)) slots.turn = OVER.test(raw) ? 180 : LEFT.test(raw) ? 270 : 90;
  if (pixels) [slots.width, slots.height] = [Number(pixels[1]), Number(pixels[2])];
  // In "png lai jpg" the last one is the target.
  const format = tokens.filter((w) => w in FORMATS).at(-1);
  if (format) slots.format = FORMATS[format];
  return slots;
}

/** "photo 300x400 png" says what to do in values, not words. */
export function claimPhoto(query: CleanQuery): number {
  const { kb, width, format, turn } = readPhoto(query);
  return query.tokens.includes('photo') && !query.tokens.includes('pdf') && (kb || width || format || turn) ? 0.85 : 0;
}
