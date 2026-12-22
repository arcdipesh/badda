import type { ToolManifest } from '@badda/core';
import { BaghChalIcon } from '@badda/ui';

export const manifest: ToolManifest = {
  id: 'bagh-chal',
  phase: 1,
  title: { en: 'Bagh-Chal', ne: 'बाघचाल' },
  label: { en: 'Bagh-Chal', ne: 'बाघचाल' },
  icon: BaghChalIcon,
  kind: 'games',
  order: 90,
  summary: { en: 'Tigers and goats, against Badda', ne: 'बाघ र बाख्रा, Badda सँग' },
  examples: ['bagh chal khelum', 'baghchal', 'tiger and goat game', 'बाघचाल खेलौं', 'bagh bakhra'],
  engines: ['game-ai'],
  readSlots: ({ tokens }) => ({ side: tokens.includes('tiger') && !tokens.includes('goat') ? 'tiger' : undefined }),
  // Its own name is enough, whatever else is said.
  claims: ({ tokens }) => (tokens.includes('baghchal') ? 0.85 : 0),
  load: async () => import('./view'),
};
