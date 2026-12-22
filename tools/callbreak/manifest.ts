import type { ToolManifest } from '@badda/core';
import { CardsIcon } from '@badda/ui';

export const manifest: ToolManifest = {
  id: 'callbreak',
  phase: 3,
  title: { en: 'Callbreak', ne: 'कलब्रेक' },
  label: { en: 'Callbreak', ne: 'कलब्रेक' },
  icon: CardsIcon,
  kind: 'games',
  order: 91,
  summary: { en: 'The card game, with three players from Badda', ne: 'तासको खेल, Badda का तीन खेलाडीसँग' },
  examples: ['callbreak khelum', 'call break', 'taas khelne', 'tas khelau', 'card game khelum', 'spades', 'कलब्रेक', 'तास खेलौं'],
  engines: ['card-ai'],
  // Its own name is enough, whatever else is said.
  claims: ({ tokens }) => (tokens.includes('callbreak') ? 0.85 : 0),
  load: async () => import('./view'),
};
