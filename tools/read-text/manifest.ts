import type { ToolManifest } from '@badda/core';
import { ReadTextIcon } from '@badda/ui';

export const manifest: ToolManifest = {
  id: 'read-text',
  phase: 1,
  title: { en: 'Read text from a photo', ne: 'फोटोबाट अक्षर निकाल्ने' },
  label: { en: 'Read text', ne: 'अक्षर' },
  icon: ReadTextIcon,
  kind: 'files',
  order: 30,
  summary: { en: 'Printed Nepali and English, and QR codes', ne: 'छापिएको नेपाली र अंग्रेजी, र QR कोड' },
  opens: ['photo'],
  quick: [
    { label: { en: 'Read the text', ne: 'अक्षर निकाल' }, say: 'photo bata text nikala', when: ({ clear, written }) => (clear ? 0 : written ? 0.9 : 0.3) },
  ],
  examples: ['photo ma k lekheko chha', 'photo bata text nikala', 'photo ko akshar copy gara', 'qr code scan', 'ocr nepali', 'read text from image', 'yo qr ma k chha', 'फोटोबाट अक्षर निकाल'],
  engines: ['ocr', 'qr', 'heic'],
  claims: ({ raw }) => (/\bqr\b|क्यूआर/i.test(raw) && /\b(bana\p{L}*|make|create|generate|generator|new)\b|बना/iu.test(raw) ? -1 : 0),
  readSlots: ({ tokens }) => ({ languages: tokens.includes('english') ? 'eng' : undefined }),
  load: async () => import('./view'),
};
