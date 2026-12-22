import type { EngineAdapter } from '@badda/core';

/** The library reads Preeti's ॉ as two marks in the wrong order: डाॅ for डॉ. */
const repaired = (text: string) => text.replace(/ाॅ/g, 'ॉ').normalize('NFC');

/** Preeti draws Nepali letters over the codes of English keys. This gives each letter its own code, or goes back. */
export const preetiFont: EngineAdapter<'legacy-font'> = {
  slot: 'legacy-font',
  info: { id: 'legacy-fonts', version: '1.0.0', name: 'legacy-fonts-to-unicode', licence: 'MIT', downloadBytes: 0 },
  supports: () => true,
  load: async () => {
    const { toUnicode, fromUnicode } = await import('legacy-fonts-to-unicode/preeti');
    return { run: async ({ text, to }) => (to === 'unicode' ? repaired(toUnicode(text)) : fromUnicode(text.normalize('NFC'))) };
  },
};
