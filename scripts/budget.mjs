// Fails the build when the app gets too heavy for a slow connection.
import { readFileSync, readdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const DIST = 'apps/web/dist';
const SHELL_KB = 150, CHUNK_KB = 100;
/** Engines that load only when their tool is used, with their own limits. */
const HEAVY = [[/^tesseract-core/, 2200], [/^pdf\.worker/, 500], [/^pdf\.min/, 200], [/^es-/, 250]];
const kb = (file) => gzipSync(readFileSync(`${DIST}/${file}`)).length / 1024;

const html = readFileSync(`${DIST}/index.html`, 'utf8');
const shell = [...html.matchAll(/(?:src|href)="\/(assets\/[^"]+\.(?:js|css))"/g)].map((m) => m[1]);
if (!shell.length) throw new Error('No shell files found in index.html');
const total = shell.reduce((sum, f) => sum + kb(f), 0);
let ok = total <= SHELL_KB;
console.log(`${ok ? 'ok  ' : 'OVER'} shell ${total.toFixed(1)} KB of ${SHELL_KB} KB`);

for (const name of readdirSync(`${DIST}/assets`).filter((f) => /\.m?js$/.test(f))) {
  if (shell.includes(`assets/${name}`)) continue;
  const size = kb(`assets/${name}`);
  const limit = HEAVY.find(([match]) => match.test(name))?.[1] ?? CHUNK_KB;
  if (size > limit) ok = false;
  console.log(`${size > limit ? 'OVER' : 'ok  '} ${name} ${size.toFixed(1)} KB of ${limit} KB`);
}
process.exit(ok ? 0 : 1);
