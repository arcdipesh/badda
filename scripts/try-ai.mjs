// How well does the AI second look read real requests? node scripts/try-ai.mjs https://badda.org
import { readFileSync } from 'node:fs';

const site = (process.argv[2] ?? 'http://localhost:4173').replace(/\/$/, '');
const { open, notOpen } = JSON.parse(readFileSync('data/routing-tests.json', 'utf8'));
// Every second phrase or so, spread over the list, and the ones that should get no tool.
const step = Math.max(1, Math.floor(open.length / 50));
const phrases = [...open.filter((_, i) => i % step === 0).slice(0, 50), ...notOpen.filter((p) => p.trim().length > 3).map((say) => ({ say, tool: null }))];
let right = 0, none = 0;
for (const { say, tool } of phrases) {
  const answer = await fetch(`${site}/api/understand`, { method: 'POST', headers: { Origin: new URL(site).origin }, body: JSON.stringify({ said: say }) });
  if (!answer.ok) { console.log(`The server said ${answer.status}: ${await answer.text()}`); process.exit(1); }
  const got = (await answer.json()).tool;
  if (got === tool) right++;
  else {
    if (!got) none++;
    console.log(`  "${say}" should be ${tool ?? 'none'}, got ${got ?? 'none'}`);
  }
}
console.log(`${right} of ${phrases.length} right, ${none} with no answer, ${phrases.length - right - none} wrong`);
