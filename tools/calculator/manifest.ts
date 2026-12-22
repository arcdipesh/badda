import type { ToolManifest } from '@badda/core';
import { EverydayMathIcon } from '@badda/ui';
import { toExpression } from './read';

export const manifest: ToolManifest = {
  id: 'calculator',
  phase: 1,
  title: { en: 'Calculator', ne: 'क्यालकुलेटर' },
  label: { en: 'Calculator', ne: 'हिसाब' },
  icon: EverydayMathIcon,
  kind: 'numbers',
  order: 60,
  summary: { en: 'Exact sums, percentages, lakh and crore', ne: 'जोड, घटाउ, प्रतिशत, लाख र करोड' },
  examples: ['1200 ko 13%', '5 lakh 50 hajar / 12', '1500 + 13%', '25 guna 4', 'hisab gara', 'calculator khola', 'सय जोड पचास हिसाब'],
  engines: ['arithmetic'],
  claims: ({ raw }) => (toExpression(raw, true) ? 0.9 : 0),
  readSlots: ({ raw }) => ({ expression: toExpression(raw, true) ?? undefined }),
  load: async () => import('./view'),
};
