import { readFileSync } from 'node:fs';
import { Readable } from 'node:stream';
import preact from '@preact/preset-vite';
import { defineConfig, type Connect, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { handle, memoryStore } from '../../packages/server/src/api';
import root from '../../package.json' with { type: 'json' };

// Preview with the live site's headers, so the browser tests catch anything they block.
const [everyPage] = readFileSync(new URL('./public/_headers', import.meta.url), 'utf8').split(/\n(?=\S)/);
const headers = Object.fromEntries([...everyPage!.matchAll(/^ {2}([\w-]+): (.+)$/gm)].map((m) => [m[1]!, m[2]!]));

/** Files that engines ask for by name, so they keep fixed addresses. */
const from = (path: string) => new URL(`../../packages/engines/node_modules/${path}`, import.meta.url);
const NAMED: Record<string, URL> = {
  // The offline worker loads this one by name.
  'open-with.js': new URL('../../packages/platform/src/open-with.js', import.meta.url),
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
/** Tells Android that the app and the site belong together. Written once the signing keys are known. */
const fingerprints = JSON.parse(readFileSync(new URL('../android/fingerprints.json', import.meta.url), 'utf8')) as string[];
const androidLink: Plugin = {
  name: 'android-link',
  generateBundle() {
    if (!fingerprints.length) return;
    for (const print of fingerprints) if (!/^([0-9A-F]{2}:){31}[0-9A-F]{2}$/.test(print)) this.error(`apps/android/fingerprints.json: "${print}" is not a SHA-256 fingerprint`);
    this.emitFile({
      type: 'asset', fileName: '.well-known/assetlinks.json',
      source: JSON.stringify([{ relation: ['delegate_permission/common.handle_all_urls'], target: { namespace: 'android_app', package_name: 'org.badda.app', sha256_cert_fingerprints: fingerprints } }]),
    });
  },
};

/** The mascot is drawn into the page itself, so he is there before any script. */
const firstScreen: Plugin = {
  name: 'first-screen',
  transformIndexHtml: (html) => html.replace('<!--mascot-->', () => readFileSync(new URL('../../brand/mascot/ready.svg', import.meta.url), 'utf8').replace(/^[\s\S]*?<svg/, '<svg class="mascot"')),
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

/** Badda's server, for `pnpm dev` and `pnpm preview`. It is the same code as on the live site, but forgets everything when it stops. */
const SERVER = process.env.BADDA_API === '1';
/** The optional second look by a language model. It needs the server too. */
const HELPER = SERVER && process.env.BADDA_AI === '1';
const api: Plugin = (() => {
  const store = memoryStore();
  const mount = ({ middlewares }: { middlewares: Connect.Server }) => {
    if (!SERVER) return;
    middlewares.use('/api', (incoming, outgoing) => {
      const url = `http://${incoming.headers.host}${incoming.originalUrl}`;
      const body = /^(GET|HEAD)$/.test(incoming.method!) ? undefined : Readable.toWeb(incoming) as ReadableStream;
      void handle(new Request(url, { method: incoming.method, headers: incoming.headers as Record<string, string>, body, duplex: 'half' } as RequestInit), store).then(async (answer) => {
        outgoing.writeHead(answer.status, Object.fromEntries(answer.headers));
        outgoing.end(Buffer.from(await answer.arrayBuffer()));
      });
    });
  };
  return { name: 'badda-server', configureServer: mount, configurePreviewServer: mount };
})();

/** Files that Android and installed desktop apps may hand to Badda. apps/android repeats the types. */
const OPENS = { 'image/jpeg': ['.jpg', '.jpeg'], 'image/png': ['.png'], 'image/webp': ['.webp'], 'image/heic': ['.heic', '.heif'], 'application/pdf': ['.pdf'], 'text/csv': ['.csv'], 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'] };

export default defineConfig({
  preview: { headers },
  define: { __VERSION__: JSON.stringify(root.version), __SERVER__: JSON.stringify(SERVER), __HELPER__: JSON.stringify(HELPER) },
  plugins: [
    preact(),
    firstScreen,
    namedFiles,
    androidLink,
    api,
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
        share_target: { action: '/open', method: 'POST', enctype: 'multipart/form-data', params: { files: [{ name: 'files', accept: Object.keys(OPENS) }] } },
        file_handlers: [{ action: '/', accept: OPENS }],
        launch_handler: { client_mode: 'navigate-existing' },
        categories: ['utilities', 'productivity'],
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        importScripts: ['/open-with.js'],
        globPatterns: ['**/*.{html,js,mjs,css,wasm,woff2,png,svg}'],
        // Big engines are kept the first time they are used, not on the first visit.
        globIgnores: ['**/tesseract*', 'assets/worker.min*', '**/pdf.worker*', 'assets/pdf.min*', 'pdfjs/**', 'cutout/**', 'heic/**', 'assets/ort-*', 'assets/u2netp*',
          // For old phones, and for letters that English and Nepali do not use.
          'assets/webp_enc-*', 'assets/*-latin-ext-*', 'assets/*-vietnamese-*'],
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
  // The security rules allow fonts as files only.
  build: { assetsInlineLimit: (file) => (file.endsWith('.woff2') ? false : undefined) },
  worker: { format: 'es' },
  server: { fs: { allow: ['../..'] } },
});
