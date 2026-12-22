import type { ToolManifest } from '@badda/core';
import { BoardIcon } from '@badda/ui';
import { mine } from './ask';

export const manifest: ToolManifest = {
  id: 'board',
  phase: 3,
  title: { en: 'Badda Board', ne: 'Badda बोर्ड' },
  label: { en: 'Board', ne: 'बोर्ड' },
  icon: BoardIcon,
  kind: 'files',
  order: 42,
  summary: { en: 'Mind maps, flowcharts and notes, joined by pipes that mean something', ne: 'माइन्ड म्याप, फ्लोचार्ट र नोट, अर्थ बोकेका पाइपले जोडिएका' },
  opens: ['photo', 'table', 'text'],
  opensMany: true,
  quick: [
    { label: { en: 'Put on a board', ne: 'बोर्डमा राख' }, say: 'badda board ma rakha', kinds: ['table', 'text'], many: false, when: ({ text = '', after }) => (after === 'board' ? 0 : text.trim().includes('\n') ? 0.7 : 0.4) },
    { label: { en: 'Put on a board', ne: 'बोर्डमा राख' }, say: 'badda board ma rakha', many: true, when: () => 0.3 },
  ],
  examples: [
    'mind map banau', 'create a mind map about construction', 'flowchart banau', 'timeline banau', 'badda board khola', 'open my board', 'whiteboard khola', 'board ma rakha', 'brainstorm garnu cha', 'माइन्ड म्याप बनाऊ', 'फ्लोचार्ट बनाऊ', 'बोर्ड खोल',
  ],
  engines: ['heic'],
  claims: ({ raw }) => mine(raw),
  readSlots: ({ raw }) => ({ ask: raw }),
  load: async () => import('./view'),
};
