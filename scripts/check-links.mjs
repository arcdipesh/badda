/**
 * Do the official addresses in Badda still answer? Run once a month by .github/workflows/links.yml.
 * It opens the front door of each .gov.np address listed in tools/services/services.ts, once, one after another. Nothing else.
 */
import { readFileSync, appendFileSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { lookup } from 'node:dns/promises';

const text = readFileSync('tools/services/services.ts', 'utf8');
// Only what people are sent to. Sources are read by a person when an entry is compared again.
const list = [...new Set([...text.matchAll(/url: '(https:\/\/[^']+)'/g)].filter((m) => !/source: \{[^}]*\}[^}]*$/.test(text.slice(text.lastIndexOf('\n', m.index), m.index))).map((m) => m[1]))]
  .filter((a) => /\.gov\.np$/.test(new URL(a).hostname) && !/\.pdf|\/file$|\/process\//.test(a));
const days = [...text.matchAll(/, checked: (?:DAY|'([\d-]+)')/g)].map((m) => m[1] ?? /DAY = '([\d-]+)'/.exec(text)[1]);

const run = (args) => new Promise((done) => execFile('curl', args, { maxBuffer: 2e7, encoding: 'utf8' }, (error, out = '', err = '') => done({ out, problem: error ? err.trim().split('\n').at(-1) ?? 'failed' : '' })));
async function open(address, extra = []) {
  const { out, problem } = await run(['-sSL', '--max-time', '30', '-A', 'Mozilla/5.0 (monthly link check, github.com/arcdipesh/badda)', '-w', '\n@@%{http_code} %{url_effective}', ...extra, address]);
  const [, code = '000', end = address] = /@@(\d+) (\S+)\s*$/.exec(out) ?? [];
  return { code, end, problem };
}
const wait = (s) => new Promise((r) => setTimeout(r, s * 1000)), out = [];
for (const address of list) {
  const { hostname } = new URL(address);
  let state = 'ok', note = '';
  if (!(await lookup(hostname).catch(() => null))) state = 'gone';
  else {
    let seen = await open(address);
    // Browsers repair an incomplete certificate chain and curl does not. It is noted, and the page is still looked at.
    if (/certificate/i.test(seen.problem)) { note = 'certificate chain incomplete'; seen = await open(address, ['--insecure']); }
    if (seen.code === '000') { await wait(20); seen = await open(address); }
    if (seen.code === '000') { state = 'silent'; note = seen.problem.slice(0, 80); }
    else if (/^(404|410)$/.test(seen.code)) { state = 'missing'; note = seen.code; }
    else note = [note, seen.code === '200' ? '' : `answered ${seen.code}`].filter(Boolean).join(', ');
    const end = new URL(seen.end).hostname;
    if (state === 'ok' && end !== hostname && end !== `www.${hostname}`) { note = [note, `leads to ${end}`].filter(Boolean).join(', '); if (!/\.gov\.np$/.test(end)) state = 'moved away'; }
  }
  out.push({ address, state, note });
  console.log(`${state.padEnd(10)} ${address}  ${note}`);
  await wait(1);
}
const oldest = days.sort()[0], bad = out.filter((o) => ['gone', 'missing', 'moved away'].includes(o.state)), silent = out.filter((o) => o.state === 'silent');
const summary = `${out.length} addresses. ${bad.length} need a look, ${silent.length} did not answer from GitHub's computer. Oldest entry compared with its source on ${oldest}.`;
console.log(`\n${summary}`);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${summary}\n\n| Address | State | Note |\n| --- | --- | --- |\n${out.map((o) => `| ${o.address} | ${o.state} | ${o.note} |`).join('\n')}\n`);
// Some offices do not answer computers abroad, so silence is only reported. A name or page that is gone is a wrong link.
if (bad.length) process.exitCode = 1;
