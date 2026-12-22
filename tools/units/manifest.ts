import type { ToolManifest } from '@badda/core';
import { UnitsIcon } from '@badda/ui';
import { readMeasure } from './read';

export const manifest: ToolManifest = {
  id: 'units',
  phase: 1,
  title: { en: 'Units', ne: 'नाप र तौल' },
  label: { en: 'Units', ne: 'नाप-तौल' },
  icon: UnitsIcon,
  kind: 'numbers',
  order: 70,
  summary: { en: 'Tola, dharni, pau, mana, pathi, kg, feet, °C and more', ne: 'तोला, धार्नी, पाउ, माना, पाथी, केजी, फिट, °C र अरू' },
  examples: ['10 tola kati gram', '5 feet 6 inch lai cm', '2 dharni lai kg', '3 pathi kati litre', '1 pau kati gram', '100 fahrenheit in celsius', '५ तोला कति ग्राम', 'unit converter'],
  engines: [],
  claims: (query) => (readMeasure(query).from ? 0.8 : 0),
  readSlots: readMeasure,
  load: async () => import('./view'),
};
