import type { ToolManifest } from '@badda/core';
import { PapersIcon } from '@badda/ui';
import { readAsked } from './read';

export const manifest: ToolManifest = {
  id: 'papers',
  phase: 2,
  title: { en: 'Research papers', ne: 'अनुसन्धान लेख' },
  label: { en: 'Papers', ne: 'अनुसन्धान' },
  icon: PapersIcon,
  kind: 'files',
  order: 35,
  summary: { en: 'Papers about Nepal and by people in Nepal, the free ones first', ne: 'नेपालबारे र नेपालीले लेखेका लेख, सित्तैमा पढ्न मिल्ने पहिले' },
  examples: [
    'landslide ko research paper khoja', 'research papers about hydropower in nepal', 'nepjol ma construction delay', 'journal article on earthquake', 'literature review ko lagi paper', 'research paper khoja', 'भूकम्प सम्बन्धी अनुसन्धान', 'जर्नल खोज',
  ],
  engines: ['papers'],
  claims: ({ raw }) => (readAsked(raw) ? 0.8 : 0),
  readSlots: ({ raw }) => ({ ...readAsked(raw) }),
  load: async () => import('./view'),
};
