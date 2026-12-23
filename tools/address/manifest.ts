import type { ToolManifest } from '@badda/core';
import { AddressIcon } from '@badda/ui';
import { claimAddress } from './read';

export const manifest: ToolManifest = {
  id: 'address',
  phase: 3,
  title: { en: 'Old and new address', ne: 'पुरानो र नयाँ ठेगाना' },
  label: { en: 'Address', ne: 'ठेगाना' },
  icon: AddressIcon,
  kind: 'files',
  order: 14,
  summary: { en: 'From an old VDC and ward to today’s municipality and ward', ne: 'पुरानो गाविस र वडाबाट अहिलेको पालिका र वडा' },
  examples: [
    'purano thegana', 'naya thegana', 'Imadol 5 hal ko thegana', 'sabik gabisa', 'old VDC to new municipality', 'पुरानो ठेगाना', 'साविक गाविस हालको पालिका',
  ],
  engines: [],
  claims: ({ raw }) => claimAddress(raw),
  readSlots: ({ raw }) => ({ ask: raw }),
  load: async () => import('./view'),
};
