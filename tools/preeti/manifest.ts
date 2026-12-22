import type { ToolManifest } from '@badda/core';
import { FontIcon } from '@badda/ui';

/** Preeti looks like "g]kfn" until the font is there: brackets and slashes in the middle of words. */
const isPreeti = (text: string) => (text.match(/[A-Za-z][\][{}\\/;|+][A-Za-z\][{}\\/;|+]/g)?.length ?? 0) > text.split(/\s+/).length * 0.12;

export const manifest: ToolManifest = {
  id: 'preeti',
  phase: 2,
  title: { en: 'Preeti and Unicode', ne: 'प्रीति र युनिकोड' },
  label: { en: 'Preeti', ne: 'प्रीति' },
  icon: FontIcon,
  kind: 'files',
  order: 29,
  summary: { en: 'Turns old Preeti text into Unicode, and back', ne: 'पुरानो प्रीति अक्षरलाई युनिकोड बनाउँछ, उल्टो पनि' },
  opens: ['text'],
  quick: [
    { label: { en: 'Preeti to Unicode', ne: 'प्रीतिबाट युनिकोड' }, say: 'preeti lai unicode banau', when: ({ text = '' }) => (isPreeti(text) ? 0.95 : /[\u0900-\u097f]/.test(text) ? 0 : 0.35) },
  ],
  examples: ['preeti to unicode', 'preeti lai unicode ma badla', 'unicode to preeti', 'preeti font convert', 'preeti ko text khulena', 'प्रीति युनिकोड', 'प्रीतिलाई युनिकोडमा बदल'],
  engines: ['legacy-font'],
  // Before the typing tool, which also listens for "unicode".
  claims: ({ raw }) => (/preeti|priti|preti|प्रीति|प्रिति/i.test(raw) ? 0.95 : 0),
  load: async () => import('./view'),
};
