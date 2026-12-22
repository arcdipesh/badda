import type { ToolManifest } from '@badda/core';
import { TypingIcon } from '@badda/ui';
import { readTyping } from './read';

export const manifest: ToolManifest = {
  id: 'typing',
  phase: 1,
  title: { en: 'Type in Nepali', ne: 'नेपालीमा लेख' },
  label: { en: 'Type Nepali', ne: 'नेपाली टाइप' },
  icon: TypingIcon,
  kind: 'files',
  order: 28,
  summary: { en: 'Turns romanized words into Nepali letters', ne: 'रोमन अक्षरलाई नेपालीमा बदल्छ' },
  examples: ['nepali typing', 'nepali ma type garnu cha', 'nepali ma lekhne', 'romanized nepali lai unicode', 'nepali unicode', 'english to nepali typing', 'nepali keyboard', 'नेपालीमा टाइप गर', 'नेपाली युनिकोड'],
  engines: ['translit'],
  claims: ({ raw }) => (readTyping(raw).text ? 0.9 : /\b(type|typing|unicode|keyboard|romani[sz]ed)\b|टाइप|युनिकोड|किबोर्ड/i.test(raw) && /nepali|नेपाली|unicode|युनिकोड/i.test(raw) ? 0.8 : 0),
  readSlots: ({ raw }) => readTyping(raw),
  load: async () => import('./view'),
};
