import type { EngineConfig } from '@badda/core';

/**
 * Which engine runs each slot. Changing a default is a one-line pull request.
 * Leave `fallback` empty for math and statistics: they must never switch silently.
 */
export const engineConfig: EngineConfig = {
  intent: { default: 'rules', fallback: [] },
  'image-codec': { default: 'jsquash', fallback: ['jsquash', 'canvas'] },
  arithmetic: { default: 'exact', fallback: [] },
  algebra: { default: 'steps', fallback: [] },
  matrix: { default: 'exact', fallback: [] },
  stats: { default: 'classic', fallback: [] },
  'legacy-font': { default: 'legacy-fonts', fallback: [] },
  translit: { default: 'word-list', fallback: [] },
  papers: { default: 'catalogues', fallback: [] },
  ocr: { default: 'tesseract', fallback: [] },
  cutout: { default: 'u2netp', fallback: [] },
  heic: { default: 'libheif', fallback: [] },
  'scan-edges': { default: 'lines', fallback: [] },
  qr: { default: 'jsqr', fallback: [] },
  'pdf-edit': { default: 'pdf-lib', fallback: [] },
  'pdf-render': { default: 'pdfjs', fallback: [] },
  'card-ai': { default: 'sampling', fallback: [] },
  'game-ai': { default: 'alpha-beta', fallback: [] },
};
