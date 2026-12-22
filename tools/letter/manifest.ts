import type { ToolManifest } from '@badda/core';
import { LetterIcon } from '@badda/ui';
import { claimLetter } from './read';

export const manifest: ToolManifest = {
  id: 'letter',
  phase: 3,
  title: { en: 'Write a nibedan', ne: 'निवेदन लेख' },
  label: { en: 'Nibedan', ne: 'निवेदन' },
  icon: LetterIcon,
  kind: 'files',
  order: 8,
  summary: { en: 'Letters for the ward, office, school and bank, in Nepali or English, ready to print', ne: 'वडा, कार्यालय, विद्यालय र बैंकका लागि निवेदन, नेपाली वा अंग्रेजीमा, छाप्न तयार' },
  examples: [
    'nibedan lekhideu', 'bida ko nibedan', 'ward office lai nibedan lekhnu paryo', 'write an application letter', 'leave application lekhideu', 'sifaris ko nibedan', 'job application lekhna', 'bijuli meter jadan ko nibedan', 'bank lai nibedan', 'निवेदन लेखिदेऊ', 'बिदाको निवेदन', 'सिफारिसको निवेदन',
  ],
  engines: ['translit', 'image-codec', 'pdf-edit'],
  claims: ({ raw }) => claimLetter(raw),
  readSlots: ({ raw }) => ({ ask: raw }),
  load: async () => import('./view'),
};
