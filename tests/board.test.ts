import { describe, expect, it } from 'vitest';
import { act, bare, cells, fromList, fromTable, laid, type Outcome } from '../tools/board/act';
import { listed, names, nodes, read } from '../tools/board/ask';
import { circle, empty, inside, named, outline, overlap, sequence, thing, type Board, type Look } from '../tools/board/graph';
import { pipe } from '../tools/board/pipe';

/** Says sentences one after another, as someone would in the box. */
function talk(...said: string[]): Outcome {
  let out: Outcome = { board: empty('x'), say: '' }, waiting = false;
  for (const s of said) {
    const c = read(s), next: Outcome | null = c ? act(out.board, c, out.picked ?? []) : bare(out.board, s, out.picked ?? [], waiting);
    if (!next) throw new Error(`Not understood: ${s}`);
    out = { ...next, picked: next.picked ?? out.picked };
    waiting = next.say === 'board-more' || next.say === 'board-empty';
  }
  return out;
}
const texts = (b: Board) => b.things.map((t) => t.text);
const bonds = (b: Board) => b.bonds.map((x) => `${thing(b, x.from)!.text} ${x.means} ${thing(b, x.to)!.text}`);
const HOUSE = 'Mind map of a new house: land (lalpurja, survey), design, materials (cement, sand and rebar), permit';

describe('sentences for the board', () => {
  it.each([
    ["Create a mind map about Nepal's construction industry", { do: 'new', look: 'mind', title: "Nepal's construction industry", nodes: [] }],
    ['Convert this diagram into a flowchart', { do: 'look', look: 'flow' }],
    ['yo lai flowchart ma badla', { do: 'look', look: 'flow' }],
    ['फ्लोचार्टमा बदल', { do: 'look', look: 'flow' }],
    ['flowchart banau', { do: 'look', look: 'flow' }],
    ['Connect these three concepts', { do: 'join', names: [], to: [], means: 'with', sure: true }],
    ['cement lai concrete sanga jod', { do: 'join', names: ['cement'], to: ['concrete'], means: 'with', sure: true }],
    ['सिमेन्ट र बालुवा जोड', { do: 'join', names: ['सिमेन्ट', 'बालुवा'], to: [], means: 'with', sure: true }],
    ['प्लास्टरको लागि वायरिङ चाहिन्छ', { do: 'join', names: ['प्लास्टर'], to: ['वायरिङ'], means: 'needs', back: undefined, sure: false }],
    ['इन्जिनियरले जग हेर्छ', { do: 'join', names: ['इन्जिनियर'], to: ['जग'], means: 'owns', back: undefined, sure: false }],
    ['प्लास्टरको लागि के के चाहिन्छ?', { do: 'ask', what: 'before', name: 'प्लास्टर' }],
    ['वायरिङ ढिलो भयो भने', { do: 'ask', what: 'after', name: 'वायरिङ' }],
    ['अनुमति लाई रातो बनाऊ', { do: 'tint', names: ['अनुमति'], tint: 'rose' }],
    ['विषय अनुसार मिलाऊ', { do: 'group', by: 'विषय' }],
    ['पहिला के गर्ने?', { do: 'ask', what: 'order', name: '' }],
    ['Organize these notes by category', { do: 'group', by: 'category' }],
    ['oi badda survey hataideu na', { do: 'remove', names: ['survey'] }],
    ['नयाँ बोर्ड', { do: 'fresh' }],
    ['add a note: call the engineer, today', { do: 'add', nodes: [{ text: 'call the engineer, today', kids: [] }], under: undefined, kind: 'card' }],
  ])('%s', (said, wanted) => expect(read(said)).toEqual(wanted));
  it('takes names in Nepali under another name', () => expect(read('सामानमा सिमेन्ट, बालुवा थप')).toMatchObject({ do: 'add', under: 'सामान', nodes: [{ text: 'सिमेन्ट' }, { text: 'बालुवा' }] }));
  // These belong to other tools, also while a board is open.
  it.each(['5000 ko 13% kati', '1200 ma 13% jod', 'add 25 and 30', '१२०० र ५०० जोड', 'photo compress gardeu', 'dui ropani ma kati aana', 'aba pdf banau', 'aaja kati gate ho', 'x^2 = 4', 'kasto cha', ''])('leaves alone: %s', (said) => expect(read(said)).toBeNull());
  it.each(['remove the background', 'photo needs to be smaller', 'make the background blue'])('is not about this board: %s', (said) => expect(act(talk(HOUSE).board, read(said)!, [])).toBeNull());
  it('splits lists', () => {
    expect(names('sand, gravel and stone')).toEqual(['sand', 'gravel', 'stone']);
    expect(names('terms and conditions, price')).toEqual(['terms and conditions', 'price']);
    expect(nodes('a (b, c (d)), e')).toEqual([{ text: 'a', kids: [{ text: 'b', kids: [] }, { text: 'c', kids: [{ text: 'd', kids: [] }] }] }, { text: 'e', kids: [] }]);
  });
});

describe('working on a board', () => {
  it('draws a mind map and goes on from there', () => {
    const { board } = talk(HOUSE, 'add roof tiles under materials', 'connect survey and design', 'rename permit to naksa pass', 'delete rebar', 'make land green');
    expect(texts(board)).toEqual(['new house', 'land', 'lalpurja', 'survey', 'design', 'materials', 'cement', 'sand', 'naksa pass', 'roof tiles']);
    expect(bonds(board)).toContain('materials has roof tiles');
    expect(bonds(board)).toContain('survey with design');
    expect(named(board, 'land')!.tint).toBe('sage');
  });
  it('asks what goes around the middle, and takes bare names', () => {
    const first = talk('mind map of a wedding');
    expect(first.say).toBe('board-more');
    expect(bonds(talk('mind map of a wedding', 'food, guests, music').board)).toEqual(['wedding has food', 'wedding has guests', 'wedding has music']);
    expect(texts(talk('mind map banau', 'my thesis', 'method, data').board)).toEqual(['my thesis', 'method', 'data']);
  });
  it('keeps the information when the look changes', () => {
    const { board } = talk(HOUSE, 'design needs survey');
    for (const look of ['flow', 'time', 'mind'] as Look[]) {
      const next = laid(board, look);
      expect(texts(next)).toEqual(texts(board));
      expect(next.bonds).toEqual(board.bonds);
    }
    const there = laid(laid(board, 'flow'), 'mind');
    expect(there.flat).toEqual(laid(board, 'mind').flat);
  });
  it('knows what waits for what', () => {
    const b = talk('flowchart: foundation -> walls -> roof -> plaster', 'plaster needs wiring', 'wiring needs walls', 'thekedar looks after roof').board, ask = (s: string) => act(b, read(s)!, [])!;
    expect(ask('what does plaster need?').names).toEqual(['foundation', 'walls', 'roof', 'wiring']);
    expect(ask('if wiring is late').names).toEqual(['plaster']);
    expect(ask('walls dhilo bhayo bhane ke hunchha').names).toEqual(['roof', 'plaster', 'wiring'].sort((x, y) => sequence(b)!.indexOf(named(b, x)!.id) - sequence(b)!.indexOf(named(b, y)!.id)));
    expect(ask('who does roof?').names).toEqual(['thekedar']);
    expect(ask('what comes first?').names![0]).toBe('foundation');
    expect(ask('what depends on plaster').say).toBe('board-nothing');
    expect(circle(b)).toBeNull();
  });
  it('says so when things wait for each other in a circle', () => {
    const out = talk('flowchart: loan -> land -> permit', 'loan needs permit');
    expect(out.say).toBe('board-loop');
    expect(new Set(out.names)).toEqual(new Set(['loan', 'land', 'permit']));
    expect(sequence(out.board)).toBeNull();
  });
  it('groups by the branches, by tags, by colour and by the columns of a table', () => {
    const frames = (b: Board) => Object.fromEntries(b.things.filter((t) => t.kind === 'frame').map((f) => [f.text, inside(b, f.id).map((t) => t.text)]));
    expect(frames(talk(HOUSE, 'group by category').board)).toMatchObject({ land: ['land', 'lalpurja', 'survey'], materials: ['materials', 'cement', 'sand', 'rebar'] });
    expect(frames(talk('mind map banau', 'buy cement #site, call bank #money, order sand #site', 'group by tag').board)).toEqual({ site: ['buy cement #site', 'order sand #site'], money: ['call bank #money'] });
    expect(Object.keys(frames(talk(HOUSE, 'make land green', 'group by colour').board))).toEqual(['plain', 'sage']);
    const table = fromTable(empty('x'), cells('Name,District\n"Rana, S",Kaski\nGurung,Lamjung\nThapa,Kaski\n'), 'people').board;
    expect(frames(act(table, read('group by district')!, [])!.board)).toEqual({ Kaski: ['Rana, S', 'Thapa'], Lamjung: ['Gurung'] });
    // Grouping again replaces the frames.
    expect(talk(HOUSE, 'group by category', 'group by colour').board.things.filter((t) => t.kind === 'frame')).toHaveLength(1);
  });
  it('reads an indented list', () => {
    expect(listed('# Thesis\n## Method\n- survey\n- interviews\n## Data')).toEqual([{ text: 'Thesis', kids: [{ text: 'Method', kids: [{ text: 'survey', kids: [] }, { text: 'interviews', kids: [] }] }, { text: 'Data', kids: [] }] }]);
    const b = fromList(empty('x'), 'House\n  Land\n    Survey\n  Design\n', 'file');
    expect(outline(b)).toEqual([{ text: 'House', depth: 0 }, { text: 'Land', depth: 1 }, { text: 'Survey', depth: 2 }, { text: 'Design', depth: 1 }]);
  });
  it('says when a name is not there', () => expect(talk(HOUSE, 'add glue under paint')).toMatchObject({ say: 'board-missing', values: { name: 'paint' } }));
});

describe('laying out', () => {
  // The same rolls every time.
  const roll = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  it('never puts two things on top of each other', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const r = roll(seed * 7919), count = 2 + Math.floor(r() * 45);
      let b = empty('x');
      const all = Array.from({ length: count }, (_, i) => `${'word '.repeat(1 + Math.floor(r() * 5))}${i}`);
      b = act(b, { do: 'add', nodes: all.map((text) => ({ text, kids: [] })) }, [])!.board;
      for (let i = 1; i < count; i++) if (r() < 0.85) b = act(b, { do: 'join', names: [all[Math.floor(r() * i)]!], to: [all[i]!], means: r() < 0.5 ? 'has' : r() < 0.5 ? 'then' : 'needs', sure: true }, [])!.board;
      expect(b.things).toHaveLength(count);
      for (const look of ['mind', 'flow', 'time', 'groups'] as Look[]) {
        const next = laid(b, look), places = Object.values(next.flat);
        expect(places.every((p) => [p.x, p.y, p.w, p.h].every(Number.isFinite))).toBe(true);
        const hits = places.flatMap((p, i) => places.slice(i + 1).filter((q) => overlap(p, q)));
        expect(hits, `${look}, seed ${seed}`).toEqual([]);
      }
    }
  });
  it('puts each step of a flowchart below what it needs', () => {
    const b = talk('flowchart: a1 -> b1 -> c1', 'c1 needs d1', 'd1 needs a1').board, y = (t: string) => b.flat[named(b, t)!.id]!.y;
    expect([y('a1') < y('b1'), y('b1') < y('c1'), y('d1') < y('c1'), y('a1') < y('d1')]).toEqual([true, true, true, true]);
  });
  it('handles 200 things quickly', () => {
    const list = Array.from({ length: 200 }, (_, i) => `${'  '.repeat(i ? 1 + (i % 3) : 0)}thing ${i}`).join('\n'), start = performance.now();
    expect(fromList(empty('x'), list, 'big').things).toHaveLength(200);
    expect(performance.now() - start).toBeLessThan(1500);
  });
  it('bends a pipe around what is in the way', () => {
    const at = (x: number, y: number) => ({ x, y, w: 100, h: 60 }), straight = pipe(at(0, 0), 'bubble', at(400, 0), 'bubble'), bent = pipe(at(0, 0), 'bubble', at(400, 0), 'bubble', [at(200, 0)]);
    expect(Math.abs(straight.mid.y)).toBeLessThan(1);
    expect(Math.abs(bent.mid.y)).toBeGreaterThan(34);
  });
});
