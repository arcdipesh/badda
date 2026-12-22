import type { ToolManifest } from '@badda/core';
import { StatisticsIcon } from '@badda/ui';
import { isStatistics, readNumbers, taskOf } from './read';

export const manifest: ToolManifest = {
  id: 'statistics',
  phase: 2,
  title: { en: 'Statistics', ne: 'तथ्याङ्कशास्त्र' },
  label: { en: 'Statistics', ne: 'तथ्याङ्क' },
  icon: StatisticsIcon,
  kind: 'numbers',
  order: 66,
  summary: { en: 'Averages, tests, regression and survey results from your own data', ne: 'आफ्नै डाटाबाट औसत, परीक्षण, रिग्रेसन र सर्वेको नतिजा' },
  opens: ['table'],
  quick: [
    { label: { en: 'Averages and tests', ne: 'औसत र परीक्षण' }, say: 'statistics khola', when: ({ text = '1' }) => (/\d/.test(text) ? 0.9 : 0.3) },
  ],
  examples: [
    '12 15 18 20 ko average', 'sample size 1200 jana', 'statistics khola', 'regression gara', 'anova test', 'two way anova', 'repeated measures anova', 'logistic regression gara', 'chi square test', 't test garnu cha', 'cronbach alpha nikala', 'rii ranking', 'correlation nikala',
    'standard deviation nikala', 'survey data analyse gara', 'visualize this dataset', 'data ko chart banau', 'normal distribution probability', 'औसत निकाल', 'तथ्याङ्क',
  ],
  engines: ['stats'],
  claims: ({ raw }) => (readNumbers(raw) ? 0.95 : isStatistics(raw) ? 0.7 : 0),
  readSlots: ({ raw }) => ({ ...(readNumbers(raw) ?? { task: taskOf(raw) }) }),
  load: async () => import('./view'),
};
