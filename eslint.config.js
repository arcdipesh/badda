import js from '@eslint/js';
import ts from 'typescript-eslint';

/** Browser features that differ between devices. Only packages/platform may touch them. */
const DEVICE = ['navigator', 'localStorage', 'sessionStorage', 'indexedDB', 'caches', 'matchMedia'];
const deny = (...patterns) => ({ 'no-restricted-imports': ['error', { patterns }] });

export default ts.config(
  { ignores: ['**/dist/**', 'node_modules/**', 'test-results/**', 'playwright-report/**'] },
  js.configs.recommended,
  ...ts.configs.recommended,
  {
    rules: {
      'no-undef': 'off',
      'no-restricted-globals': ['error', ...DEVICE.map((name) => ({ name, message: 'Use the Platform contract. Only packages/platform talks to the device.' })),
        { name: 'setInterval', message: 'React to signals instead of polling.' },
        { name: 'MutationObserver', message: 'React to signals instead of watching the page.' }],
    },
  },
  { files: ['packages/platform/**', 'e2e/**', 'live/**'], rules: { 'no-restricted-globals': 'off' } },
  { files: ['packages/core/src/**'], rules: deny({ group: ['@badda/*', '**/apps/**', '**/tools/**'], message: 'Core is the bottom layer: it imports no other part of Badda.' }) },
  { files: ['packages/engines/src/**'], rules: deny({ group: ['@badda/platform', '@badda/web', '**/apps/**', '**/tools/**'], message: 'Engines may import core only.' }) },
  { files: ['packages/platform/src/**'], rules: deny({ group: ['@badda/engines', '@badda/web', '**/apps/**', '**/tools/**'], message: 'Platform may import core only.' }) },
  {
    files: ['tools/**'],
    rules: deny(
      { group: ['../*'], message: 'A tool may not reach outside its folder. Shared code belongs in packages/core.' },
      { group: ['@badda/engines', '@badda/platform', '@badda/web'], message: 'Tools use ctx.engines and ctx.platform, never an engine or device directly.' },
      { group: ['lucide-preact'], message: 'Import icons from @badda/ui.' },
      { group: ['@jsquash/*'], message: 'Libraries live behind an engine slot in packages/engines.' }),
  },
  { files: ['packages/server/src/**'], rules: deny({ group: ['*'], message: 'The server imports nothing, so it runs anywhere.' }) },
  { files: ['packages/ui/src/**'], rules: deny({ group: ['@badda/*', '**/apps/**', '**/tools/**'], message: 'UI imports no other part of Badda.' }) },
  { files: ['apps/**'], rules: deny({ group: ['lucide-preact'], message: 'Import icons from @badda/ui.' }) },
  { files: ['packages/engines/src/heic/worker.js'], languageOptions: { globals: { importScripts: 'readonly', self: 'readonly' } } },
  { files: ['scripts/**'], rules: { 'no-restricted-globals': 'off' } },
);
