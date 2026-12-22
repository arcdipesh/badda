import type { ToolManifest } from '@badda/core';
import { ShareIcon } from '@badda/ui';

export const manifest: ToolManifest = {
  id: 'share',
  phase: 1,
  title: { en: 'Share a file with a link', ne: 'लिङ्कबाट फाइल पठाऊ' },
  label: { en: 'Share', ne: 'सेयर' },
  icon: ShareIcon,
  kind: 'files',
  order: 55,
  summary: { en: 'A locked link that stops working after a few days', ne: 'केही दिनपछि आफैं बन्द हुने सुरक्षित लिङ्क' },
  opens: ['photo', 'pdf', 'table', 'text', 'office'],
  quick: [
    { label: { en: 'Make a link', ne: 'लिङ्क बनाऊ' }, say: 'share link banau', when: ({ after }) => (after ? 0.58 : 0.35) },
  ],
  examples: ['file share garnu cha', 'share link banau', 'file ko link banaideu', 'sathi lai file pathau', 'send a file', 'file sharing', 'फाइल पठाउ', 'लिङ्क बनाउ', 'फाइल सेयर गर'],
  engines: [],
  needs: ['server'],
  load: async () => import('./view'),
};
