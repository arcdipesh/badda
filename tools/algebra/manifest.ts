import type { ToolManifest } from '@badda/core';
import { AlgebraIcon } from '@badda/ui';
import { readMatrix } from './matrix-read';
import { readAsked } from './read';

export const manifest: ToolManifest = {
  id: 'algebra',
  phase: 2,
  title: { en: 'Algebra and calculus', ne: 'बीजगणित र क्याल्कुलस' },
  label: { en: 'Algebra', ne: 'बीजगणित' },
  icon: AlgebraIcon,
  kind: 'numbers',
  order: 65,
  summary: { en: 'Equations, derivatives, integrals, limits and matrices, with the steps', ne: 'समीकरण, डेरिभेटिभ, इन्टिग्रल, लिमिट र म्याट्रिक्स, चरणसहित' },
  examples: [
    'x^2 - 5x + 6 = 0 solve gara', 'x^2 sin x ko derivative nikala', 'integrate x e^x', 'limit sin x / x x->0', 'factorise x^2 - 9',
    'equation solve gara', 'algebra khola', 'derivative nikala', 'integration gara', 'calculus', 'matrix ko determinant nikala', 'inverse of a matrix', 'बीजगणित', 'समीकरण हल गर',
  ],
  engines: ['algebra', 'matrix'],
  // Above the calculator, which would read this x as "times".
  claims: ({ raw }) => (readMatrix(raw) || readAsked(raw) ? 0.95 : 0),
  readSlots: ({ raw }) => ({ ...(readMatrix(raw) ?? readAsked(raw)) }),
  load: async () => import('./view'),
};
