import type { ToolManifest } from '@badda/core';
import { TinGutiIcon } from '@badda/ui';

export const manifest: ToolManifest = {
  id: 'tin-guti',
  phase: 3,
  title: { en: 'Tin Guti', ne: 'तीन गोटी' },
  label: { en: 'Tin Guti', ne: 'तीन गोटी' },
  icon: TinGutiIcon,
  kind: 'games',
  order: 92,
  summary: { en: 'Three pieces in a line, against Badda', ne: 'तीन गोटी एकै रेखामा, Badda सँग' },
  examples: ['tin guti khelum', 'tin goti', 'teen guti khelne', 'three in a row game', 'तीन गोटी', 'तीन गुटी खेलौं'],
  engines: ['game-ai'],
  // Its own name is enough, whatever else is said.
  claims: ({ tokens }) => (tokens.includes('tinguti') ? 0.85 : 0),
  load: async () => import('./view'),
};
