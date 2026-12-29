import type { ToolManifest } from '@badda/core';
import { PhotoIcon } from '@badda/ui';
import { PASSPORT, claimPhoto, readPhoto } from './read';

const KB = 1024;

export const manifest: ToolManifest = {
  id: 'photo',
  phase: 1,
  title: { en: 'Photo', ne: 'फोटो' },
  label: { en: 'Photo', ne: 'फोटो' },
  icon: PhotoIcon,
  kind: 'files',
  order: 10,
  summary: { en: 'Crop, brighten, turn, resize, get under a size limit, or change JPG, PNG and WebP', ne: 'काट्ने, उज्यालो पार्ने, घुमाउने, नाप र साइज मिलाउने, JPG, PNG र WebP मा बदल्ने' },
  opens: ['photo'],
  quick: [
    // The limit steps down with the photo, so it always asks for something that changes it.
    { label: { en: 'Under 200 KB', ne: '२०० KB भित्र' }, say: 'photo compress 200 kb', home: true, when: ({ bytes, written, clear }) => (clear || bytes < 240 * KB ? 0 : written ? 0.7 : bytes > 1000 * KB ? 0.9 : 0.75) },
    { label: { en: 'Under 100 KB', ne: '१०० KB भित्र' }, say: 'photo compress 100 kb', when: ({ bytes, clear }) => (clear || bytes >= 240 * KB || bytes < 120 * KB ? 0 : 0.6) },
    { label: { en: 'Under 50 KB', ne: '५० KB भित्र' }, say: 'photo compress 50 kb', when: ({ bytes, clear }) => (clear || bytes >= 120 * KB || bytes < 60 * KB ? 0 : 0.42) },
    { label: { en: 'Save as JPG', ne: 'JPG बनाऊ' }, say: 'photo lai jpg banau', when: ({ end, clear }) => (clear ? 0 : /hei[cf]/.test(end) ? 0.97 : end === 'webp' ? 0.8 : end === 'png' ? 0.44 : 0) },
    { label: { en: 'White background', ne: 'सेतो ब्याकग्राउन्ड' }, say: 'photo lai jpg banau', when: ({ clear }) => (clear ? 0.95 : 0) },
    { label: { en: 'Passport size', ne: 'पासपोर्ट साइज' }, say: 'photo passport size', many: false, when: ({ written, width = 1, height = 1, after }) => (written || (width === PASSPORT.width && height === PASSPORT.height) ? 0 : after === 'cutout' ? 0.9 : height > width ? 0.65 : 0.3) },
    // Once the photo is open here, these are beside it.
    { label: { en: 'Crop it', ne: 'काट' }, say: 'photo crop gara', many: false, when: ({ clear, written, after }) => (after === 'photo' || written ? 0 : clear ? 0.3 : 0.6) },
    { label: { en: 'Improve it', ne: 'राम्रो बनाऊ' }, say: 'photo enhance gara', many: false, when: ({ clear, written, after }) => (after === 'photo' || clear || written ? 0 : 0.58) },
    { label: { en: 'Name and date', ne: 'नाम र मिति' }, say: 'photo ma naam ra miti lekha', many: false, when: ({ width: w = 1, height: h = 1, written, after }) => (after === 'photo' || written ? 0 : w / h > 0.6 && w / h < 0.9 ? 0.56 : 0.2) },
    { label: { en: 'Turn it', ne: 'घुमाऊ' }, say: 'photo ghumau', many: false, when: ({ clear }) => (clear ? 0.2 : 0.4) },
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
    'photo rotate gara',
    'photo ghumaideu',
    'photo passport size banau',
    'photo crop gardeu',
    'photo ujyalo banaideu',
    'photo black and white banau',
    'photo edit garnu cha',
    'photo ma naam ra miti lekhideu',
    'फोटोमा नाम र मिति लेखिदेऊ',
    'फोटो काटिदेऊ',
    'फोटो उज्यालो बनाऊ',
  ],
  engines: ['image-codec', 'heic'],
  claims: claimPhoto,
  readSlots: readPhoto,
  load: async () => import('./view'),
};
