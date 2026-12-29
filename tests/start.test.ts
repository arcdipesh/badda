import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import replies from '../data/replies.json';

const page = readFileSync('apps/web/index.html', 'utf8');

it('the browser may run the line at the top of the page, and nothing else that is written into it', () => {
  const lines = [...page.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => `'sha256-${createHash('sha256').update(m[1]!).digest('base64')}'`);
  const allowed = readFileSync('apps/web/public/_headers', 'utf8').match(/'sha256-[^']+'/g);
  expect(allowed).toEqual(lines);
});

it('the first screen says what Badda will say', () => {
  expect(page).toContain(`<h1><span class="en">${replies.greeting.friendly.en}</span><span class="ne">${replies.greeting.friendly.ne}</span></h1>`);
});
