import { readFileSync } from 'node:fs';
import preact from '@preact/preset-vite';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import root from '../../package.json' with { type: 'json' };

// Preview with the live site's security policy, so the browser tests catch anything it blocks.
const policy = readFileSync(new URL('./public/_headers', import.meta.url), 'utf8').match(/Content-Security-Policy: (.+)/)![1]!;

export default defineConfig({
  preview: { headers: { 'Content-Security-Policy': policy } },
  define: { __VERSION__: JSON.stringify(root.version) },
  plugins: [
    preact(),
    VitePWA({
      registerType: 'prompt',
      manifest: {
        id: '/',
        name: 'Badda',
        short_name: 'Badda',
        description: 'Handy tools for Nepal that work offline',
        lang: 'en',
        start_url: '/',
        display: 'standalone',
        background_color: '#ffb81c',
        theme_color: '#ffb81c',
        categories: ['utilities', 'productivity'],
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: { globPatterns: ['**/*.{html,js,css,wasm,woff2,png}'], maximumFileSizeToCacheInBytes: 3_000_000 },
    }),
  ],
  resolve: { dedupe: ['preact', '@preact/signals'] },
  // jSquash finds its .wasm next to its own file, which pre-bundling would break.
  optimizeDeps: { exclude: ['@jsquash/jpeg', '@jsquash/webp'] },
  worker: { format: 'es' },
  server: { fs: { allow: ['../..'] } },
});
