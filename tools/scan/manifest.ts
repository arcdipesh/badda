import type { ToolManifest } from '@badda/core';
import { ScanIcon } from '@badda/ui';

export const manifest: ToolManifest = {
  id: 'scan',
  phase: 1,
  title: { en: 'Scan a document', ne: 'कागजात स्क्यान' },
  label: { en: 'Scan', ne: 'स्क्यान' },
  icon: ScanIcon,
  kind: 'files',
  order: 35,
  summary: { en: 'Photograph papers, straighten them and save one PDF', ne: 'कागजको फोटो खिचेर सिधा पार्ने र एउटै PDF बनाउने' },
  opens: ['photo'],
  opensMany: true,
  quick: [
    { label: { en: 'Clean up as a scan', ne: 'स्क्यान बनाऊ' }, say: 'document scan gara', home: true, when: ({ written, clear, after }) => (clear || after === 'cutout' ? 0 : written ? 0.98 : written === undefined ? 0.5 : 0.25) },
  ],
  examples: [
    'dherai page haru scan gara', 'photo scan gara', 'document scan gara', 'kagaj scan garnu paryo', 'nagarikta scan garde', 'camscanner jasto scan', 'scan paper to pdf', 'form scan garera pdf banau', 'कागजात स्क्यान गर'],
  engines: ['scan-edges', 'image-codec', 'pdf-edit', 'heic'],
  readSlots: ({ tokens }) => ({ look: tokens.includes('print') ? 'print' : undefined }),
  load: async () => import('./view'),
};
