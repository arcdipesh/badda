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
  examples: ['bagh chal khelum', 'game khelne', 'baghchal', 'badda sanga khelau', 'tiger and goat game', 'बाघचाल खेलौं', 'bagh bakhra'],
  engines: ['game-ai'],
  readSlots: ({ tokens }) => ({ side: tokens.includes('tiger') && !tokens.includes('goat') ? 'tiger' : undefined }),
  load: async () => import('./view'),
};
