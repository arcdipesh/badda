import type { ToolManifest } from '@badda/core';
import { DatesIcon } from '@badda/ui';
import { readDate } from './read';

export const manifest: ToolManifest = {
  id: 'dates',
  phase: 1,
  title: { en: 'Nepali calendar and dates', ne: 'पात्रो र मिति' },
  label: { en: 'Calendar', ne: 'पात्रो' },
  icon: DatesIcon,
  kind: 'numbers',
  order: 15,
  summary: { en: 'A Nepali calendar with public holidays, and BS to AD dates', ne: 'बिदासहितको पात्रो, र वि.सं. र ईस्वी सन्' },
  examples: ['aaja kati gate ho', '2081-05-12 lai AD ma', '2055 baisakh 3', '28 Aug 2024 nepali miti', 'BS to AD', 'nepali date converter', 'nepali calendar', 'patro hera', 'yo mahina ko bida', 'नेपाली पात्रो', 'आजको मिति', 'aaja kun bar'],
  engines: [],
  // "Photo ma naam ra miti 2083-09-14 lekha": that date goes on the photo.
  claims: (query) => (query.tokens.includes('photo') ? 0 : readDate(query).from ? (/(?<!\p{L})(naam|name|नाम)(?!\p{L})/iu.test(query.raw) ? 0.8 : 1) : readDate(query).age && /nikal|calculat|kati|how|hisab|hunchha|निकाल|कति/iu.test(query.raw) ? 0.8 : query.tokens.some((w) => w === 'calendar' || w === 'holiday') && !/nibedan|niwedan|nivedan|application|letter|निवेदन/i.test(query.raw) ? 0.8 : 0),
  readSlots: readDate,
  load: async () => import('./view'),
  strip: async () => import('./strip'),
};
