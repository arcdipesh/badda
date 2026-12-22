import type { ToolManifest } from '@badda/core';
import { CutoutIcon } from '@badda/ui';

const COLOURS = ['white', 'blue', 'red'];

export const manifest: ToolManifest = {
  id: 'cutout',
  phase: 1,
  title: { en: 'Remove a background', ne: 'ब्याकग्राउन्ड हटाउने' },
  label: { en: 'Cutout', ne: 'कटआउट' },
  icon: CutoutIcon,
  kind: 'files',
  order: 20,
  summary: { en: 'Keep the person or thing, on clear, white or any colour', ne: 'मान्छे वा सामान मात्र राख्ने, पारदर्शी, सेतो वा अरू रङमा' },
  opens: ['photo'],
  quick: [
    { label: { en: 'Remove background', ne: 'ब्याकग्राउन्ड हटाऊ' }, say: 'remove background', home: true, when: ({ clear, written, after }) => (clear || after === 'cutout' ? 0 : written ? 0.2 : 0.7) },
  ],
  examples: ['yesko bg hataideu ta', 'photo ko background hatau', 'remove background', 'background white banau', 'photo ma nilo background rakha', 'bg change gara', 'ब्याकग्राउन्ड हटाइदेउ'],
  engines: ['cutout', 'image-codec', 'heic'],
  readSlots: ({ tokens }) => ({ background: COLOURS.find((c) => tokens.includes(c)) }),
  load: async () => import('./view'),
};
