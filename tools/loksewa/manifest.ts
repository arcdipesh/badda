import type { ToolManifest } from '@badda/core';
import { StudyIcon } from '@badda/ui';
import { claimLoksewa } from './read';

export const manifest: ToolManifest = {
  id: 'loksewa',
  phase: 3,
  title: { en: 'Lok Sewa', ne: 'लोक सेवा' },
  label: { en: 'Lok Sewa', ne: 'लोक सेवा' },
  icon: StudyIcon,
  kind: 'numbers',
  order: 9,
  summary: { en: 'Practice questions, and what each exam asks', ne: 'अभ्यास प्रश्न, र कुन परीक्षामा के सोधिन्छ' },
  examples: [
    'lok sewa', 'lok sewa ko tayari', 'kharidar ko syllabus', 'nayab subba ko form', 'samvidhan ko prashna sodha', 'gk quiz', 'लोक सेवा तयारी', 'खरिदारको पाठ्यक्रम', 'सामान्य ज्ञानको प्रश्न सोध',
  ],
  engines: [],
  claims: ({ raw }) => claimLoksewa(raw),
  readSlots: ({ raw }) => ({ ask: raw }),
  load: async () => import('./view'),
};
