import type { ToolManifest } from '@badda/core';
import { DatesIcon } from '@badda/ui';
import { readDate } from './read';

export const manifest: ToolManifest = {
  id: 'dates',
  phase: 1,
  title: { en: 'Nepali dates', ne: 'मिति' },
  label: { en: 'Dates', ne: 'मिति' },
  icon: DatesIcon,
  kind: 'numbers',
  order: 80,
  summary: { en: 'Bikram Sambat to AD and back, with the weekday', ne: 'वि.सं. र ईस्वी सन्, बारसहित' },
  examples: ['aaja kati gate ho', '2081-05-12 lai AD ma', '2055 baisakh 3', '28 Aug 2024 nepali miti', 'BS to AD', 'nepali date converter', 'आजको मिति', 'aaja kun bar'],
  engines: [],
  claims: (query) => (readDate(query).from ? 1 : 0),
  readSlots: readDate,
  load: async () => import('./view'),
};
