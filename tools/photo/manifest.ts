import type { ToolManifest } from '@badda/core';
import { PhotoIcon } from '@badda/ui';
import { claimPhoto, readPhoto } from './read';

export const manifest: ToolManifest = {
  id: 'photo',
  phase: 1,
  title: { en: 'Photo', ne: 'फोटो' },
  label: { en: 'Photo', ne: 'फोटो' },
  icon: PhotoIcon,
  kind: 'files',
  order: 10,
  summary: { en: 'Get under a size limit, resize, or change JPG, PNG and WebP', ne: 'साइज घटाउने, नाप मिलाउने, JPG, PNG र WebP मा बदल्ने' },
  opens: ['photo'],
  quick: [
    { label: { en: 'Under 200 KB', ne: '२०० KB भित्र' }, say: 'photo compress 200 kb', home: true },
  ],
  examples: [
    'photo compress garde 200 kb',
    'oi badda yo photo compress gardeu ta',
    'photo ko size ghatau',
    'make my image smaller',
    'photo resize 300x400',
    'png lai jpg banau',
    'webp photo to png',
    'फोटो सानो गरिदेउ',
  ],
  engines: ['image-codec', 'heic'],
  claims: claimPhoto,
  readSlots: readPhoto,
  load: async () => import('./view'),
};
