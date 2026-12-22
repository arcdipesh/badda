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
  examples: ['photo lai pdf banau', 'pdf merge gara', 'duita pdf jod', 'pdf compress garde', 'pdf ko page split', 'pdf lai jpg', 'पिडिएफ जोड्ने'],
  engines: ['pdf-edit', 'pdf-render', 'image-codec', 'heic'],
  readSlots: readPdf,
  load: async () => import('./view'),
};
