import type { CleanQuery, Slots, ToolManifest } from '@badda/core';

/** "200 kb" or "1.5 mb" becomes a size limit in KB. */
export function readLimit({ tokens }: CleanQuery): Slots {
  const at = tokens.findIndex((w, i) => i > 0 && (w === 'kb' || w === 'mb') && Number(tokens[i - 1]) > 0);
  return at < 0 ? {} : { kb: Math.round(Number(tokens[at - 1]) * (tokens[at] === 'mb' ? 1024 : 1)) };
}

export const manifest: ToolManifest = {
  id: 'photo-compress',
  phase: 1,
  title: { en: 'Compress a photo', ne: 'फोटो सानो बनाउने' },
  summary: { en: 'Get a photo under a size limit, for forms and uploads', ne: 'फारम र अपलोडका लागि फोटोको साइज घटाउने' },
  examples: [
    'photo compress garde 200 kb',
    'oi badda yo photo compress garde ta',
    'photo ko size ghatau',
    'make my image smaller',
    'फोटो सानो गरिदेउ',
  ],
  engines: ['image-codec'],
  readSlots: readLimit,
  load: async () => import('./view'),
};
