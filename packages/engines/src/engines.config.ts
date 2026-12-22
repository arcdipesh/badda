import type { EngineConfig } from '@badda/core';

/**
 * Which engine runs each slot. Changing a default is a one-line pull request.
 * Leave `fallback` empty for math and statistics: they must never switch silently.
 */
export const engineConfig: EngineConfig = {
  intent: { default: 'rules', fallback: [] },
  'image-codec': { default: 'mozjpeg', fallback: ['canvas'] },
};
