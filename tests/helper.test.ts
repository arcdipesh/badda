import { describe, expect, it } from 'vitest';
import { TOOLS, handle, type Model } from '../packages/server/src/api';
import { loadManifests } from './helpers';

const ask = (body: string, model?: Model, headers: Record<string, string> = { Origin: 'https://badda.org' }) =>
  handle(new Request('https://badda.org/api/understand', { method: 'POST', body, headers }), undefined, 0, model);
const said = (text: string) => JSON.stringify({ said: text });
const saying = (content: unknown): Model => async () => ({ choices: [{ message: { content } }] });

describe('the second look', () => {
  it('knows every tool in the words of its manifest', async () => {
    expect(TOOLS).toEqual(Object.fromEntries(Object.entries(await loadManifests()).map(([id, m]) => [id, m.summary.en])));
  });
  it('gives back the name of a tool, however it was written', async () => {
    for (const word of ['units', ' Units.\n', '**units**', '"units"']) expect(await (await ask(said('x'), saying(word))).json()).toEqual({ tool: 'units' });
    expect(await (await ask(said('x'), async () => ({ response: 'bagh-chal' }))).json()).toEqual({ tool: 'bagh-chal' });
  });
  it('lets nothing else out', async () => {
    for (const word of ['none', 'units, photo', 'Here is a poem about rivers', 'constructor', 'toString', '__proto__', '', null, { a: 1 }]) expect(await (await ask(said('write a poem'), saying(word))).json()).toEqual({ tool: null });
  });
  it('sends only the words, cut to 200 letters', async () => {
    let seen: Parameters<Model>[0] = [];
    await ask(JSON.stringify({ said: `  ${'क'.repeat(300)}`, secret: 'history' }), async (m) => { seen = m; return null; });
    expect(seen[1]).toEqual({ role: 'user', content: 'क'.repeat(200) });
    expect(JSON.stringify(seen)).not.toContain('history');
  });
  it('is off without a model, says busy when the day is used up, and turns away other sites and odd bodies', async () => {
    const model = saying('units');
    expect((await ask(said('x'))).status).toBe(503);
    expect((await ask(said('x'), async () => { throw new Error('out of neurons'); })).status).toBe(503);
    expect((await ask(said('x'), model, { Origin: 'https://evil.example' })).status).toBe(403);
    expect((await ask('x'.repeat(2000), model)).status).toBe(413);
    for (const body of ['', 'null', '[]', '{"said":5}', '{"said":" "}']) expect((await ask(body, model)).status).toBe(400);
  });
});
