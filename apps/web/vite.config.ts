import { readFileSync } from 'node:fs';
import preact from '@preact/preset-vite';
import { defineConfig, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import root from '../../package.json' with { type: 'json' };

// Preview with the live site's headers, so the browser tests catch anything they block.
const [everyPage] = readFileSync(new URL('./public/_headers', import.meta.url), 'utf8').split(/\n(?=\S)/);
const headers = Object.fromEntries([...everyPage!.matchAll(/^ {2}([\w-]+): (.+)$/gm)].map((m) => [m[1]!, m[2]!]));

/** Files that engines ask for by name, so they keep fixed addresses. */
const from = (path: string) => new URL(`../../packages/engines/node_modules/${path}`, import.meta.url);
const NAMED: Record<string, URL> = {
  // PDF.js needs these when a page holds a JPEG 2000 or JBIG2 scan.
  'pdfjs/openjpeg.wasm': from('pdfjs-dist/wasm/openjpeg.wasm'),
  'pdfjs/jbig2.wasm': from('pdfjs-dist/wasm/jbig2.wasm'),
  'pdfjs/qcms_bg.wasm': from('pdfjs-dist/wasm/qcms_bg.wasm'),
  'cutout/u2netp.onnx': new URL('../../packages/engines/models/u2netp.onnx', import.meta.url),
  // LGPL files stay whole and separate, with their licence beside them.
  'heic/worker.js': new URL('../../packages/engines/src/heic/worker.js', import.meta.url),
  'heic/libheif.js': from('libheif-js/libheif-wasm/libheif.js'),
  'heic/libheif.wasm': from('libheif-js/libheif-wasm/libheif.wasm'),
  'heic/LICENSE.txt': from('libheif-js/libheif-wasm/LICENSE'),
  // The word list is CC BY-SA, so it stays a file of its own, with its licence beside it.
  'nepali/words.txt': new URL('../../packages/engines/data/nepali/words.txt', import.meta.url),
  'nepali/chat.txt': new URL('../../packages/engines/data/nepali/chat.txt', import.meta.url),
  'nepali/LICENSE.txt': new URL('../../packages/engines/data/nepali/LICENSE.txt', import.meta.url),
  'ocr/eng.traineddata.gz': from('@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz'),
  'ocr/nep.traineddata.gz': from('@tesseract.js-data/nep/4.0.0_best_int/nep.traineddata.gz'),
};
const namedFiles: Plugin = {
  name: 'named-files',
  configureServer(server) {
    server.middlewares.use((request, response, next) => {
      const file = NAMED[(request.url ?? '').slice(1).split('?')[0]!];
      if (file) response.end(readFileSync(file));
      else next();
    });
  },
  generateBundle() {
    for (const [fileName, path] of Object.entries(NAMED)) this.emitFile({ type: 'asset', fileName, source: readFileSync(path) });
  },
};

export default defineConfig({
  preview: { headers },
  define: { __VERSION__: JSON.stringify(root.version) },
  plugins: [
    preact(),
    namedFiles,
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
        background_color: '#f3f4f6',
        theme_color: '#dfe8f6',
        categories: ['utilities', 'productivity'],
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{html,js,mjs,css,wasm,woff2,png,svg}'],
        // Big engines are kept the first time they are used, not on the first visit.
        globIgnores: ['**/tesseract*', 'assets/worker.min*', '**/pdf.worker*', 'assets/pdf.min*', 'pdfjs/**', 'cutout/**', 'heic/**', 'assets/ort-*', 'assets/u2netp*'],
        maximumFileSizeToCacheInBytes: 3_000_000,
        clientsClaim: true,
        runtimeCaching: [{
          urlPattern: ({ sameOrigin, url }) => sameOrigin && /^\/(assets|pdfjs|ocr|cutout|heic|nepali)\//.test(url.pathname),
          handler: 'CacheFirst',
          options: { cacheName: 'engines', expiration: { maxEntries: 40 }, cacheableResponse: { statuses: [200] } },
        }],
      },
    }),
  ],
  resolve: { dedupe: ['preact', '@preact/signals'] },
  // jSquash finds its .wasm next to its own file, which pre-bundling would break.
  optimizeDeps: { exclude: ['@jsquash/jpeg', '@jsquash/webp', 'pdfjs-dist', 'onnxruntime-web'] },
  worker: { format: 'es' },
  server: { fs: { allow: ['../..'] } },
});
