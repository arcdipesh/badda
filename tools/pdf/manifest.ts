import type { ToolManifest } from '@badda/core';
import { PdfIcon } from '@badda/ui';
import { readPdf } from './read';

export const manifest: ToolManifest = {
  id: 'pdf',
  phase: 1,
  title: { en: 'PDF', ne: 'PDF' },
  label: { en: 'PDF', ne: 'PDF' },
  icon: PdfIcon,
  kind: 'files',
  order: 40,
  summary: { en: 'Photos to PDF, join, pick pages, make smaller, pages to photos', ne: 'फोटोबाट PDF, जोड्ने, पेज छान्ने, सानो बनाउने, पेजको फोटो' },
  opens: ['photo', 'pdf'],
  opensMany: true,
  quick: [
    { label: { en: 'Make a PDF', ne: 'PDF बनाऊ' }, say: 'photo lai pdf banau', kinds: ['photo'], home: true, when: ({ count, written, clear }) => (count > 1 ? 0.95 : clear ? 0.3 : written ? 0.85 : 0.55) },
    { label: { en: 'Join them', ne: 'जोड' }, say: 'pdf merge gara', kinds: ['pdf'], many: true, when: () => 0.95 },
    { label: { en: 'Make it smaller', ne: 'सानो बनाऊ' }, say: 'pdf compress garde', kinds: ['pdf'], many: false, when: ({ bytes, name }) => (/-small\.pdf$/.test(name) || bytes < 150 * 1024 ? 0 : bytes > 1024 * 1024 ? 0.9 : 0.55) },
    { label: { en: 'Pick pages', ne: 'पेज छान' }, say: 'pdf ko page split', kinds: ['pdf'], many: false, when: ({ name, after }) => (/-pages\.pdf$/.test(name) || after === 'letter' ? 0 : 0.5) },
    { label: { en: 'Pages to photos', ne: 'पेजलाई फोटो बनाऊ' }, say: 'pdf lai jpg', kinds: ['pdf'], many: false, when: () => 0.45 },
  ],
  examples: ['photo lai pdf banau', 'pdf merge gara', 'duita pdf jod', 'pdf compress garde', 'pdf ko page split', 'pdf lai jpg', 'पिडिएफ जोड्ने'],
  engines: ['pdf-edit', 'pdf-render', 'image-codec', 'heic'],
  readSlots: readPdf,
  load: async () => import('./view'),
};
