import type { ToolManifest } from '@badda/core';
import { OfficeIcon } from '@badda/ui';
import { claimService } from './read';

export const manifest: ToolManifest = {
  id: 'services',
  phase: 3,
  title: { en: 'Sarkari sewa', ne: 'सरकारी सेवा' },
  label: { en: 'Sarkari sewa', ne: 'सरकारी सेवा' },
  icon: OfficeIcon,
  kind: 'files',
  order: 9,
  summary: { en: 'Which office, its real website, and what to take with you', ne: 'कुन कार्यालय, त्यसको असली वेबसाइट, र के के लैजाने' },
  examples: [
    'sarkari sewa', 'passport kasari banaune', 'driving licence renew garnu cha', 'nagarikta ko lagi k k chahincha', 'police report online', 'shram swikriti', 'राहदानी कसरी बनाउने', 'लाइसेन्स नवीकरण', 'सरकारी सेवा',
  ],
  engines: [],
  claims: ({ raw }) => claimService(raw),
  readSlots: ({ raw }) => ({ ask: raw }),
  load: async () => import('./view'),
};
