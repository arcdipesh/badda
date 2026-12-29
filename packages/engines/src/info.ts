import type { EngineInfo } from '@badda/core';

/** What is known about an engine before it is downloaded. */
export const INFO = {
  stepsAlgebra: { id: 'steps', version: '1', name: 'Badda algebra', licence: 'Apache-2.0', downloadBytes: 0 },
  exactMatrix: { id: 'exact', version: '1', name: 'Badda matrices', licence: 'Apache-2.0', downloadBytes: 0 },
  classicStats: { id: 'classic', version: '1', name: 'Badda statistics', licence: 'Apache-2.0', downloadBytes: 0 },
  paperCatalogues: { id: 'catalogues', version: '1', name: 'OpenAlex and Crossref', licence: 'Apache-2.0', downloadBytes: 0 },
  wordListTranslit: { id: 'word-list', version: '1.0.0', name: 'Badda word list', licence: 'Apache-2.0, with a CC BY-SA 4.0 word list', downloadBytes: 390_000 },
  lineScanEdges: { id: 'lines', version: '1', name: 'Badda edges', licence: 'Apache-2.0', downloadBytes: 0 },
  alphaBeta: { id: 'alpha-beta', version: '1', name: 'Alpha-beta', licence: 'Apache-2.0', downloadBytes: 0 },
  sampling: { id: 'sampling', version: '1', name: 'Card guesser', licence: 'Apache-2.0', downloadBytes: 0 },
  exactArithmetic: { id: 'exact', version: '1', name: 'Exact fractions', licence: 'Apache-2.0', downloadBytes: 0 },
} satisfies Record<string, EngineInfo>;
