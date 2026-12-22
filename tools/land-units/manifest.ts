import type { ToolManifest } from '@badda/core';
import { LandIcon } from '@badda/ui';
import { readLand } from './read';

export const manifest: ToolManifest = {
  id: 'land-units',
  phase: 1,
  title: { en: 'Land units', ne: 'जग्गाको नाप' },
  label: { en: 'Land', ne: 'जग्गा' },
  icon: LandIcon,
  kind: 'numbers',
  order: 50,
  summary: { en: 'Ropani, aana, bigha, kattha, square metres and feet', ne: 'रोपनी, आना, बिघा, कट्ठा, वर्गमिटर र वर्गफिट' },
  examples: [
    '8 aana lai ropani',
    '1 bigha kati kattha',
    '2 ropani 3 aana in sq ft',
    '500 sq m to aana',
    'jagga ko area convert gara',
    '5 dhur 2 paisa 3 daam',
    '५ आना कति वर्गमिटर',
  ],
  engines: [],
  claims: (query) => (readLand(query).from ? 0.8 : 0),
  readSlots: readLand,
  load: async () => import('./view'),
};
