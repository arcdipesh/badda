import { useComputed, useSignal } from '@preact/signals';
import { useEffect, useLayoutEffect, useRef } from 'preact/hooks';
import { fileKind, openPhoto, openTable, type ToolViewProps } from '@badda/core';
import { AddIcon, CloseIcon, ColourIcon, ConnectIcon, DeleteIcon, DownloadIcon, EditIcon, OutlineIcon, RedoIcon, ShapeIcon, TurnRoundIcon, UndoIcon, WholeIcon } from '@badda/ui';
import { act, bare, cells, fromList, fromTable, laid, sentences, type Outcome } from './act';
import { read } from './ask';
import { draw } from './draw';
import { add, change, inside, join, outline, place, remove, thing, titleOf, type Board, type Bond, type Kind, type Look, type Meaning, type Place, type Thing, type Tint } from './graph';
import { bounds } from './layout';
import { between, drawn, pipe, signpost } from './pipe';
import { board, commit, drop, fresh, future, keepPhoto, keeps, open, past, photos, ready, saved } from './store';
import { GROUPS, MEANINGS, SAY, STARTS, TEXT } from './words';
import './board.css';

interface Camera { x: number; y: number; z: number }
type Gesture =
  | { kind: 'pan'; from: Camera }
  | { kind: 'pinch'; from: Camera; far: number; mid: { x: number; y: number } }
  | { kind: 'move'; places: Record<string, Place> }
  | { kind: 'size'; id: string; was: Place }
  | { kind: 'reach'; from: string };
const TINTS: Tint[] = ['plain', 'sky', 'sage', 'rose'], SHAPES: Kind[] = ['bubble', 'step', 'choice', 'card'];
const LABELS = Object.fromEntries(Object.entries(MEANINGS).map(([m, { label }]) => [m, label]));
const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));

export function View({ slots, opened, made, hear, ctx, lang, say }: ToolViewProps) {
  const { platform } = ctx;
  const root = useRef<HTMLDivElement>(null), camera = useSignal<Camera>({ x: 0, y: 0, z: 1 });
  const picked = useSignal<string[]>([]), lit = useSignal<string[]>([]), told = useSignal<{ names: string[]; line: boolean } | null>(null);
  const editing = useSignal<string | null>(null), joining = useSignal<string | null>(null), reaching = useSignal<{ x: number; y: number } | null>(null);
  /** Places while something moves, by hand or by itself. */
  const moving = useSignal<Record<string, Place> | null>(null), sure = useSignal(false), extra = useSignal('');
  const waiting = useRef(false), blank = useRef<string | null>(null), frame = useRef(0);
  const b = board.value, flat = moving.value ?? b?.flat ?? {};
  const places = useComputed(() => moving.value ?? board.value?.flat ?? {});

  /* ---- seeing ---- */

  /** The camera that shows these places, with room for the buttons above and below. */
  function view(list: Place[], most = 1.1): Camera {
    const { clientWidth: w, clientHeight: h } = root.current!, a = bounds(list), under = told.value ? 76 : 68, z = clamp(Math.min((w - 36) / (a.right - a.left), (h - 68 - under) / (a.bottom - a.top)), 0.12, most);
    return { z, x: w / 2 - ((a.left + a.right) / 2) * z, y: (h + 68 - under) / 2 - ((a.top + a.bottom) / 2) * z };
  }
  /** Things glide to their new places, so the eye can follow what went where. */
  function glide(from: Record<string, Place>, to: Record<string, Place>, look?: Camera) {
    cancelAnimationFrame(frame.current);
    const cam = camera.value, still = getComputedStyle(root.current!).getPropertyValue('--still').trim() === '1', start = performance.now();
    const step = (now: number) => {
      const t = still ? 1 : clamp((now - start) / 340, 0, 1), k = 1 - (1 - t) ** 3, mix = (p: number, q: number) => p + (q - p) * k;
      moving.value = t === 1 ? null : Object.fromEntries(Object.entries(to).map(([id, p]) => { const o = from[id]; return [id, o ? { x: mix(o.x, p.x), y: mix(o.y, p.y), w: mix(o.w, p.w), h: mix(o.h, p.h) } : p]; }));
      if (look) camera.value = { x: mix(cam.x, look.x), y: mix(cam.y, look.y), z: mix(cam.z, look.z) };
      if (t < 1) frame.current = requestAnimationFrame(step);
    };
    step(start);
  }
  const whole = () => glide(board.value!.flat, board.value!.flat, view(Object.values(board.value!.flat)));
  const seen = (id: string) => {
    const p = board.value!.flat[id]!, { x, y, z } = camera.value, { clientWidth: w, clientHeight: h } = root.current!;
    return (p.x - p.w / 2) * z + x > 8 && (p.x + p.w / 2) * z + x < w - 8 && (p.y - p.h / 2) * z + y > 56 && (p.y + p.h / 2) * z + y < h - 60;
  };

  /* ---- changing ---- */

  /** Keeps a change made by hand, tidying up again if the board is still in one of its looks. */
  function keep(next: Board, tidy = false, how?: 'undo' | 'redo') {
    const old = places.value, done = tidy && next.look ? laid(next) : next;
    [lit.value, told.value, sure.value] = [[], null, false];
    commit(platform, done, how);
    picked.value = picked.value.filter((id) => thing(done, id) || done.bonds.some((x) => x.id === id));
    if (tidy || how) glide(old, done.flat);
  }
  function show(out: Outcome) {
    const old = places.value, before = board.value;
    [editing.value, joining.value, sure.value] = [null, null, false];
    commit(platform, out.board);
    if (out.picked || out.names?.length) picked.value = out.picked ?? [];
    lit.value = out.lit ?? [];
    told.value = out.names?.length ? { names: out.names, line: out.say === 'board-loop' || out.say === 'board-order' } : null;
    say(out.say, out.values);
    waiting.current = out.say === 'board-more' || out.say === 'board-empty';
    const chosen = picked.value[0], look = out.look === 'picked' && chosen ? view([out.board.flat[chosen]!]) : out.look === 'all' || out.lit?.some((id) => thing(out.board, id) && !seen(id)) ? view(Object.values(out.board.flat)) : undefined;
    if (out.board !== before || look) glide(old, out.board.flat, look);
    if (out.say === 'board-name' && out.picked?.[0]) { blank.current = editing.value = out.picked[0]; }
  }
  const back = () => past.value.length && keep(past.value.at(-1)!, false, 'undo');
  const again = () => future.value.length && keep(future.value[0]!, false, 'redo');
  const addBlank = () => show(act(board.value!, { do: 'add', nodes: [{ text: '', kids: [] }] }, picked.value)!);

  function written(id: string, words: string | null) {
    if (editing.value !== id) return;
    editing.value = null;
    const isNew = blank.current === id;
    blank.current = null;
    if (words?.trim()) return keep(change(board.value!, id, { text: words.trim() }), true);
    // A bubble that never got a name was never there.
    if (isNew && past.value.length) { keep(past.value.at(-1)!, false, 'undo'); future.value = []; picked.value = []; }
  }

  /* ---- sentences ---- */

  const picture = async () => {
    const now = board.value!, blob = await draw(now, root.current!, photos.value, LABELS, lang), name = (titleOf(now) || 'board').replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').slice(0, 40).replace(/^-|-$/g, '') || 'board';
    return new File([blob], `${name}.png`, { type: 'image/png' });
  };
  /** Does what a sentence says. False when it is about something else. `first` opened the tool, so a new drawing gets a board of its own. */
  async function take(raw: string, first = false): Promise<boolean> {
    await ready(platform);
    const wait = waiting.current, c = read(raw), now = () => board.value!;
    if (!c) {
      const out = bare(now(), raw, picked.value, wait);
      if (/pdf|पीडीएफ|print|share|pathau|पठाऊ/i.test(raw) && now().things.length) {
        // Another tool does the rest, with a picture of the board in the box.
        made?.([await picture()]);
        return false;
      }
      if (!out) return false;
      show(out);
      return true;
    }
    if (c.do === 'new' || c.do === 'fresh' || (first && c.do === 'chain')) fresh(platform);
    if (c.do === 'fresh') { [picked.value, lit.value, told.value] = [[], [], null]; waiting.current = true; say('board-empty'); return true; }
    if (c.do === 'undo') { if (back()) say('board-back'); return true; }
    if (c.do === 'redo') { if (again()) say('board-back'); return true; }
    if (c.do === 'whole') { whole(); return true; }
    if (!now().things.length && ['picture', 'text', 'clear', 'group', 'tidy'].includes(c.do)) { say('board-empty'); return true; }
    if (c.do === 'picture') { made?.([await picture()]); say('board-picture'); return true; }
    if (c.do === 'text') {
      const list = [...outline(now()).map(({ text, depth }) => `${'  '.repeat(depth)}- ${text.replace(/\n/g, ' ')}`), ...(now().bonds.some((x) => x.means !== 'has') ? ['', ...sentences(now(), (m) => MEANINGS[m].says[lang])] : [])].join('\n');
      made?.([new File([list], 'board.txt', { type: 'text/plain' })]);
      say('board-picture');
      return true;
    }
    const out = act(now(), c, picked.value, (k) => GROUPS[k]?.[lang] ?? k);
    if (!out) return false;
    show(out);
    return true;
  }

  async function takeFiles(files: File[]) {
    await ready(platform);
    for (const file of files) {
      const kind = fileKind(file), name = file.name.replace(/\.[^.]+$/, '');
      if (kind === 'photo') {
        try {
          const photo = await openPhoto(file, ctx.engines), small = Math.min(1, 1200 / Math.max(photo.width, photo.height)), canvas = document.createElement('canvas');
          [canvas.width, canvas.height] = [Math.round(photo.width * small), Math.round(photo.height * small)];
          canvas.getContext('2d')!.drawImage(photo, 0, 0, canvas.width, canvas.height);
          const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/webp', 0.85)), w = canvas.height > canvas.width ? 170 : 230;
          const at = act(board.value!, { do: 'add', nodes: [{ text: '', kids: [] }], kind: 'picture' }, [])!;
          const id = at.picked![0]!, key = await keepPhoto(platform, blob!), size = { w, h: Math.round((w * canvas.height) / canvas.width) };
          const next = change(at.board, id, { picture: key });
          show({ board: next.look ? laid(place(next, { [id]: { ...next.flat[id]!, ...size } })) : place(next, { [id]: { ...next.flat[id]!, ...size } }), say: 'board-added', values: { count: '1' }, look: 'all', picked: [id] });
        } catch { say('photo-failed'); }
      } else if (kind === 'table' || kind === 'text') {
        fresh(platform);
        const read = await openTable(file);
        if (typeof read === 'string') { say('files-unknown'); continue; }
        const content = read[0]!.text, table = kind === 'table' ? fromTable(board.value!, cells(content), name) : { board: fromList(board.value!, content, name), left: 0 };
        extra.value = table.left ? TEXT.more[lang].replace('{count}', String(table.left)) : '';
        show({ board: table.board, say: table.board.things.length ? 'board-made' : 'board-empty', values: { count: String(table.board.things.length) }, look: 'all', picked: [] });
      }
    }
  }
  const latest = useRef(take);
  latest.current = take;

  useEffect(() => {
    hear?.((raw) => latest.current(raw));
    void ready(platform).then(async () => {
      if (!root.current) return;
      camera.value = view(Object.values(board.value!.flat));
      if (opened?.length) return takeFiles(opened);
      const asked = String(slots.ask ?? '');
      if (asked && (await latest.current(asked, true))) return;
      say(board.value!.things.length ? 'board-open' : 'board-empty');
      waiting.current = !board.value!.things.length;
    });
    return () => { hear?.(null); cancelAnimationFrame(frame.current); };
  }, []);

  /* ---- fingers and mouse ---- */

  const down = useRef(new Map<number, { x: number; y: number }>()), gesture = useRef<Gesture | null>(null), start = useRef({ x: 0, y: 0, moved: false, on: '' }), last = useRef(0), press = useRef<ReturnType<typeof setTimeout>>(undefined);
  const spot = (e: { clientX: number; clientY: number }) => { const r = root.current!.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const inWorld = (p: { x: number; y: number }) => ({ x: (p.x - camera.value.x) / camera.value.z, y: (p.y - camera.value.y) / camera.value.z });
  const zoom = (at: { x: number; y: number }, by: number, from = camera.value) => { const z = clamp(from.z * by, 0.12, 3); camera.value = { z, x: at.x - ((at.x - from.x) * z) / from.z, y: at.y - ((at.y - from.y) * z) / from.z }; };
  /** The top thing under a point. Frames lie at the bottom. */
  const under = (p: { x: number; y: number }, not = '') => [...board.value!.things].sort((x, y) => Number(x.kind === 'frame') - Number(y.kind === 'frame') || board.value!.things.indexOf(y) - board.value!.things.indexOf(x))
    .find((t) => { const a = places.value[t.id]!; return t.id !== not && Math.abs(p.x - a.x) <= a.w / 2 && Math.abs(p.y - a.y) <= a.h / 2; })?.id;

  function onDown(e: PointerEvent) {
    const target = e.target as Element;
    if (target.closest('.bar, .telling, textarea, .start button') || !b || (e.pointerType === 'mouse' && e.button > 1)) return;
    if (editing.value) (document.activeElement as HTMLElement | null)?.blur();
    cancelAnimationFrame(frame.current);
    moving.value = null;
    root.current!.setPointerCapture(e.pointerId);
    const at = spot(e);
    down.current.set(e.pointerId, at);
    clearTimeout(press.current);
    if (down.current.size === 2) {
      const [p, q] = [...down.current.values()] as [typeof at, typeof at];
      reaching.value = null;
      start.current.moved = true;
      gesture.current = { kind: 'pinch', from: camera.value, far: Math.hypot(p.x - q.x, p.y - q.y) || 1, mid: { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 } };
      return;
    }
    const id = target.closest('[data-id]')?.getAttribute('data-id') ?? '', on = thing(b, id);
    start.current = { ...at, moved: false, on: id };
    if (target.closest('.handle.size')) gesture.current = { kind: 'size', id: picked.value[0]!, was: b.flat[picked.value[0]!]! };
    else if (target.closest('.handle')) gesture.current = { kind: 'reach', from: picked.value[0]! };
    else if (on && !joining.value && e.button !== 1) {
      // Everything selected moves together, and a frame takes along what is in it.
      const group = picked.value.includes(id) ? picked.value.filter((x) => thing(b, x)) : [id], ids = new Set(group.flatMap((x) => [x, ...inside(b, x).map((t) => t.id)]));
      gesture.current = { kind: 'move', places: Object.fromEntries([...ids].map((x) => [x, b.flat[x]!])) };
      press.current = setTimeout(() => { if (!start.current.moved && down.current.size === 1) { start.current.moved = true; gesture.current = null; toggle(id); } }, 480);
    } else gesture.current = { kind: 'pan', from: camera.value };
  }
  function onMove(e: PointerEvent) {
    if (!down.current.has(e.pointerId)) return;
    const at = spot(e), g = gesture.current, { z } = camera.value, dx = at.x - start.current.x, dy = at.y - start.current.y;
    down.current.set(e.pointerId, at);
    if (g?.kind === 'pinch') {
      const [p, q] = [...down.current.values()] as [typeof at, typeof at], mid = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
      zoom(g.mid, Math.hypot(p.x - q.x, p.y - q.y) / g.far, g.from);
      camera.value = { ...camera.value, x: camera.value.x + mid.x - g.mid.x, y: camera.value.y + mid.y - g.mid.y };
      return;
    }
    if (!start.current.moved && Math.hypot(dx, dy) < 6) return;
    if (!g) return;
    start.current.moved = true;
    clearTimeout(press.current);
    if (g.kind === 'pan') camera.value = { ...g.from, x: g.from.x + dx, y: g.from.y + dy };
    if (g.kind === 'move') moving.value = { ...board.value!.flat, ...Object.fromEntries(Object.entries(g.places).map(([id, p]) => [id, { ...p, x: p.x + dx / z, y: p.y + dy / z }])) };
    if (g.kind === 'size') moving.value = { ...board.value!.flat, [g.id]: resized(g.was, dx / z, dy / z) };
    if (g.kind === 'reach') reaching.value = inWorld(at);
  }
  const resized = (p: Place, dx: number, dy: number): Place => { const w = Math.max(64, p.w + dx), h = Math.max(44, p.h + dy); return { w, h, x: p.x + (w - p.w) / 2, y: p.y + (h - p.h) / 2 }; };
  function onUp(e: PointerEvent) {
    if (!down.current.delete(e.pointerId)) return;
    clearTimeout(press.current);
    const g = gesture.current, at = spot(e), now = board.value!;
    if (g?.kind === 'pinch') {
      // One finger may stay down: it goes on moving the board.
      const left = [...down.current.values()][0];
      if (left) { start.current = { ...left, moved: true, on: '' }; gesture.current = { kind: 'pan', from: camera.value }; } else gesture.current = null;
      return;
    }
    gesture.current = null;
    if (e.type === 'pointercancel') { moving.value = reaching.value = null; return; }
    if (!start.current.moved) return tap(start.current.on, at, e.shiftKey || e.ctrlKey || e.metaKey);
    if (g?.kind === 'move' && moving.value) {
      let next: Board = { ...place(now, moving.value), look: undefined };
      moving.value = null;
      for (const id of Object.keys(g.places)) {
        const t = thing(next, id)!, p = next.flat[id]!;
        if (t.kind === 'frame' || (t.in && t.in in g.places)) continue;
        const home = next.things.find((f) => f.kind === 'frame' && Math.abs(p.x - next.flat[f.id]!.x) < next.flat[f.id]!.w / 2 && Math.abs(p.y - next.flat[f.id]!.y) < next.flat[f.id]!.h / 2)?.id;
        if (home !== t.in) next = change(next, id, { in: home });
      }
      keep(next);
      if (!picked.value.includes(start.current.on)) picked.value = [start.current.on];
    }
    if (g?.kind === 'size' && moving.value) { const next = { ...place(now, moving.value), look: undefined }; moving.value = null; keep(next); }
    if (g?.kind === 'reach' && reaching.value) {
      const to = under(reaching.value, g.from), spotAt = reaching.value;
      reaching.value = null;
      if (to) return link(g.from, to);
      // Let go over nothing: a new bubble, already connected.
      const { board: more, id } = add(now, { text: '', kind: thing(now, g.from)!.kind === 'step' || thing(now, g.from)!.kind === 'choice' ? 'step' : 'bubble', at: spotAt });
      keep({ ...join(more, g.from, id, usual(now)), look: undefined });
      picked.value = [id];
      blank.current = editing.value = id;
    }
  }
  /** What a pipe drawn by hand means, until someone says otherwise. */
  const usual = (now: Board): Meaning => (now.look === 'flow' || now.look === 'time' || now.things.some((t) => t.kind === 'step') ? 'then' : 'with');
  function link(from: string, to: string) {
    joining.value = null;
    const next = join(board.value!, from, to, usual(board.value!)), pipeId = next.bonds.find((x) => x.from === from && x.to === to)?.id;
    if (next === board.value) return;
    show({ ...act(next, { do: 'ask', what: 'circle', name: '' }, [])!, board: next, ...(act(next, { do: 'ask', what: 'circle', name: '' }, [])!.say === 'board-loop' ? {} : { say: 'board-joined' }), picked: pipeId ? [pipeId] : [] });
  }
  const toggle = (id: string) => (picked.value = picked.value.includes(id) ? picked.value.filter((x) => x !== id) : [...picked.value.filter((x) => thing(board.value!, x)), id]);
  function tap(id: string, at: { x: number; y: number }, more: boolean) {
    const now = board.value!, quick = performance.now() - last.current < 350, on = thing(now, id);
    last.current = performance.now();
    if (joining.value) { if (on && id !== joining.value) return link(joining.value, id); if (!on) joining.value = null; return; }
    if (on && more) return void toggle(id);
    if (on && picked.value.length === 1 && picked.value[0] === id) { if (on.kind !== 'picture') editing.value = id; return; }
    if (id) { picked.value = [id]; return; }
    if (quick) {
      const { board: next, id: made } = add(now, { text: '', kind: now.look === 'flow' || now.look === 'time' ? 'step' : 'bubble', at: inWorld(at) });
      keep({ ...next, look: undefined });
      picked.value = [made];
      blank.current = editing.value = made;
      return;
    }
    [picked.value, lit.value, told.value] = [[], [], null];
  }
  function onWheel(e: WheelEvent) {
    if ((e.target as Element).closest('.bar')) return;
    e.preventDefault();
    const size = e.deltaMode ? 16 : 1;
    if (e.ctrlKey || e.metaKey) zoom(spot(e), Math.exp(-clamp(e.deltaY * size, -60, 60) * 0.01));
    else camera.value = { ...camera.value, x: camera.value.x - e.deltaX * size, y: camera.value.y - e.deltaY * size };
  }
  const takeAway = () => { const gone = picked.value; if (gone.length) { keep(remove(board.value!, gone), true); picked.value = []; } };
  function onKey(e: KeyboardEvent) {
    if ((e.target as Element).closest('textarea, select')) return;
    const id = (e.target as Element).closest('[data-id]')?.getAttribute('data-id'), on = id ? thing(board.value!, id) : undefined, key = e.key.toLowerCase();
    const step = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[key];
    if ((e.ctrlKey || e.metaKey) && key === 'z') { if (e.shiftKey) again(); else back(); }
    else if ((e.ctrlKey || e.metaKey) && key === 'y') again();
    else if (key === 'escape') [picked.value, lit.value, told.value, joining.value] = [[], [], null, null];
    else if (!on || (e.target as Element).closest('.bar')) return;
    else if (step) { const p = board.value!.flat[id!]!; keep({ ...place(board.value!, { [id!]: { ...p, x: p.x + step[0]! * 16, y: p.y + step[1]! * 16 } }), look: undefined }); }
    else if (key === 'enter') { if (joining.value) link(joining.value, id!); else if (on.kind !== 'picture') editing.value = id!; }
    else if (key === ' ') toggle(id!);
    else if (key === 'c') { picked.value = [id!]; joining.value = id!; }
    else if (key === 'delete' || key === 'backspace') { picked.value = [id!]; takeAway(); root.current?.focus(); }
    else return;
    e.preventDefault();
  }

  /* ---- the screen ---- */

  const chosen = picked.value.map((id) => b && thing(b, id)).filter((t): t is Thing => !!t), one = chosen.length === 1 ? chosen[0] : undefined, tube = b?.bonds.find((x) => x.id === picked.value[0]);
  const next = <T,>(all: T[], now: T) => all[(all.indexOf(now) + 1) % all.length]!;
  const each = (now: (t: Thing) => Partial<Thing>, tidy = false) => keep(chosen.reduce((all, t) => change(all, t.id, now(t)), board.value!), tidy);
  const { x, y, z } = camera.value, item = (t: Thing) => (
    <ThingView key={t.id} t={t} p={flat[t.id] ?? b!.flat[t.id]!} label={GROUPS[t.kind]?.[lang] ?? ''} picked={picked.value.includes(t.id)} lit={lit.value.includes(t.id)} editing={editing.value === t.id}
      src={photos.value[t.picture ?? '']} done={(words) => written(t.id, words)} focus={() => { if (!down.current.size && !joining.value && !picked.value.includes(t.id)) picked.value = [t.id]; }} />
  );
  const looks: Look[] = ['mind', 'flow', 'time'], list = b ? outline(b) : [], says = b ? sentences(b, (m) => MEANINGS[m].says[lang]) : [];
  return (
    <>
      {!keeps.value && <p class="problem" role="alert">{TEXT.unsaved[lang]}</p>}
      {extra.value && <p class="quiet">{extra.value}</p>}
      <div
        ref={root} class={lit.value.length ? 'canvas answering' : 'canvas'} role="group" aria-label={TEXT.canvas[lang]} tabIndex={-1}
        onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onWheel={onWheel} onKeyDown={onKey}
      >
        {b && (
          <div class="world" style={{ transform: `translate(${x}px, ${y}px) scale(${z})` }}>
            {b.things.filter((t) => t.kind === 'frame').map(item)}
            <svg>
              {drawn(b).map((bond) => <PipeView key={bond.id} bond={bond} b={b} flat={flat} label={MEANINGS[bond.means].label?.[lang]} says={sentences({ ...b, bonds: [{ ...bond, means: bond.means === 'has' ? 'with' : bond.means }] }, () => MEANINGS[bond.means].says[lang])[0]!} picked={picked.value[0] === bond.id} lit={lit.value.includes(bond.id)} />)}
              {reaching.value && one && <line class="reaching" x1={flat[one.id]!.x} y1={flat[one.id]!.y} x2={reaching.value.x} y2={reaching.value.y} />}
            </svg>
            {b.things.filter((t) => t.kind !== 'frame').map(item)}
            {one && !editing.value && !joining.value && !moving.value && (
              <>
                {one.kind !== 'frame' && <button type="button" tabIndex={-1} class="handle" aria-label={TEXT.reach[lang]} title={TEXT.reach[lang]} style={{ left: `${flat[one.id]!.x + flat[one.id]!.w / 2 + 17 / z}px`, top: `${flat[one.id]!.y}px`, transform: `scale(${1 / z})` }} />}
                <button type="button" tabIndex={-1} class="handle size" aria-label={TEXT.resize[lang]} title={TEXT.resize[lang]} style={{ left: `${flat[one.id]!.x + flat[one.id]!.w / 2 + 3 / z}px`, top: `${flat[one.id]!.y + flat[one.id]!.h / 2 + 3 / z}px`, transform: `scale(${1 / z})` }} />
              </>
            )}
          </div>
        )}
        {b && !b.things.length && (
          <div class="start">
            <p>{TEXT.start[lang]}</p>
            <div class="chips">{STARTS.map((s) => <button key={s.en} type="button" onClick={() => void take(s[lang])}>{s[lang]}</button>)}</div>
          </div>
        )}
        <div class="bar first"><Press label={TEXT.add[lang]} onClick={addBlank}><AddIcon size={22} /></Press></div>
        <div class="bar top">
          <Press label={TEXT.undo[lang]} disabled={!past.value.length} onClick={back}><UndoIcon size={22} /></Press>
          <Press label={TEXT.redo[lang]} disabled={!future.value.length} onClick={again}><RedoIcon size={22} /></Press>
          <Press label={TEXT.whole[lang]} disabled={!b?.things.length} onClick={whole}><WholeIcon size={22} /></Press>
        </div>
        {told.value && !picked.value.length && <p class="telling" role="status"><span class={told.value.line ? 'names line' : 'names'}>{told.value.names.map((name, i) => <span key={i}>{name}</span>)}</span><button type="button" onClick={() => { [told.value, lit.value] = [null, []]; }}>{TEXT.close[lang]}</button></p>}
        {joining.value ? (
          <div class="bar under"><button type="button" onClick={() => (joining.value = null)}>{TEXT.other[lang]} <CloseIcon size={20} /><span class="hidden">{TEXT.cancel[lang]}</span></button></div>
        ) : tube ? (
          <div class="bar under">
            <select aria-label={TEXT.means[lang]} value={tube.means} onChange={(e) => show({ ...looping(join(b!, tube.from, tube.to, e.currentTarget.value as Meaning)), picked: [tube.id] })}>
              {(Object.keys(MEANINGS) as Meaning[]).map((m) => <option key={m} value={m}>{MEANINGS[m].name[lang]}</option>)}
            </select>
            <Press label={TEXT.turn[lang]} onClick={() => show({ ...looping(join(b!, tube.to, tube.from, tube.means)), picked: [tube.id] })}><TurnRoundIcon size={22} /></Press>
            <Press away label={TEXT.remove[lang]} onClick={takeAway}><DeleteIcon size={22} /></Press>
          </div>
        ) : chosen.length > 0 && !editing.value && (
          <div class="bar under">
            {one && one.kind !== 'picture' && <Press label={TEXT.edit[lang]} onClick={() => (editing.value = one.id)}><EditIcon size={22} /></Press>}
            {one?.kind !== 'frame' && <Press label={TEXT.connect[lang]} onClick={() => (one ? (joining.value = one.id) : void take('connect these'))}><ConnectIcon size={22} />{TEXT.connect[lang]}</Press>}
            {!chosen.some((t) => t.kind === 'picture') && <Press label={TEXT.colour[lang]} onClick={() => { const to = next(TINTS, chosen[0]!.tint ?? 'plain'); each(() => ({ tint: to })); }}><ColourIcon size={22} /></Press>}
            {chosen.every((t) => SHAPES.includes(t.kind)) && <Press label={TEXT.shape[lang]} onClick={() => { const to = next(SHAPES, chosen[0]!.kind); each(() => ({ kind: to })); }}><ShapeIcon size={22} /></Press>}
            <Press away label={TEXT.remove[lang]} onClick={takeAway}><DeleteIcon size={22} /></Press>
          </div>
        )}
      </div>
      <div class="board-row">
        {looks.map((l) => <button key={l} type="button" aria-pressed={b?.look === l} disabled={!b?.things.length} onClick={() => show(act(b!, { do: 'look', look: l }, [])!)}>{TEXT[l][lang]}</button>)}
        <button type="button" disabled={!b?.things.length} onClick={() => show(act(b!, { do: 'group', by: 'colour' }, [], (k) => GROUPS[k]?.[lang] ?? k)!)}>{TEXT.groups[lang]}</button>
        <button type="button" disabled={!b?.things.length} onClick={() => void take('save as a picture')}><DownloadIcon size={20} />{TEXT.picture[lang]}</button>
        <button type="button" disabled={!b?.things.length} onClick={() => void take('save as a list')}><OutlineIcon size={20} />{TEXT.list[lang]}</button>
        <button type="button" disabled={!b?.things.length} onClick={() => void take('new board')}><AddIcon size={20} />{TEXT.fresh[lang]}</button>
        {saved.value.length > 0 && (
          <select aria-label={TEXT.boards[lang]} value={b?.things.length ? b.id : ''} onChange={(e) => { [picked.value, lit.value, told.value] = [[], [], null]; void open(platform, e.currentTarget.value).then(() => { camera.value = view(Object.values(board.value!.flat)); say('board-open'); }); }}>
            {!b?.things.length && <option value="">{TEXT.boards[lang]}</option>}
            {saved.value.map((s) => <option key={s.id} value={s.id}>{s.title || TEXT.untitled[lang]}</option>)}
          </select>
        )}
      </div>
      {list.length > 0 && (
        <details class="all">
          <summary>{TEXT.says[lang]}</summary>
          <ul class="outline">{list.map((l, i) => <li key={i} style={{ paddingLeft: `${l.depth * 1.25}rem` }}>{l.text}</li>)}</ul>
          {says.length > 0 && <ul>{says.map((s, i) => <li key={i}>{s}</li>)}</ul>}
          <div class="actions"><button type="button" class="danger" onClick={() => { if (!sure.value) { sure.value = true; return; } sure.value = false; picked.value = []; void drop(platform).then(() => { camera.value = view(Object.values(board.value!.flat)); say('board-removed'); }); }}><DeleteIcon />{TEXT[sure.value ? 'sure' : 'drop'][lang]}</button></div>
        </details>
      )}
      <details class="all">
        <summary>{TEXT.how[lang]}</summary>
        <ul class="outline">{SAY.map((s) => <li key={s.en}>“{s[lang]}”</li>)}</ul>
      </details>
    </>
  );
}

/** After a change to a pipe: does anything now wait for itself? */
function looping(now: Board): Outcome {
  const loop = act(now, { do: 'ask', what: 'circle', name: '' }, [])!;
  return loop.say === 'board-loop' ? loop : { board: now, say: 'board-joined' };
}

function Press({ label, away, disabled, onClick, children }: { label: string; away?: boolean; disabled?: boolean; onClick: () => void; children: preact.ComponentChildren }) {
  return <button type="button" class={away ? 'away' : undefined} aria-label={label} title={label} disabled={disabled} onClick={onClick}>{children}</button>;
}

function ThingView({ t, p, label, picked, lit, editing, src, done, focus }: { t: Thing; p: Place; label: string; picked: boolean; lit: boolean; editing: boolean; src?: string; done: (words: string | null) => void; focus: () => void }) {
  return (
    <div
      data-id={t.id} role="button" tabIndex={editing ? -1 : 0} aria-pressed={picked} aria-label={[t.text, label].filter(Boolean).join(', ')} onFocus={focus}
      class={`thing ${t.kind} ${t.tint ?? 'plain'}${picked ? ' picked' : ''}${lit ? ' lit' : ''}`}
      style={{ transform: `translate(${p.x - p.w / 2}px, ${p.y - p.h / 2}px)`, width: `${p.w}px`, height: `${p.h}px` }}
    >
      {t.kind === 'choice' && <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polygon points="50,1 99,50 50,99 1,50" /></svg>}
      {t.kind === 'picture' ? src && <img src={src} alt={t.text} /> : editing ? <Words text={t.text} done={done} /> : <span>{t.text}</span>}
      {t.kind === 'card' && !editing && Object.entries(t.facts ?? {}).map(([k, v]) => <small key={k}><b>{k}:</b> {v}</small>)}
    </div>
  );
}
function Words({ text, done }: { text: string; done: (words: string | null) => void }) {
  const box = useRef<HTMLTextAreaElement>(null), over = useRef(false);
  const end = (words: string | null) => { if (!over.current) { over.current = true; done(words); } };
  useLayoutEffect(() => { box.current?.focus({ preventScroll: true }); box.current?.select(); }, []);
  return (
    <textarea
      ref={box} rows={1} defaultValue={text} aria-label={text || '…'} onBlur={(e) => end(e.currentTarget.value)}
      onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); end(e.currentTarget.value); } if (e.key === 'Escape') { e.stopPropagation(); end(null); } }}
    />
  );
}
function PipeView({ bond, b, flat, label, says, picked, lit }: { bond: Bond; b: Board; flat: Record<string, Place>; label?: string; says: string; picked: boolean; lit: boolean }) {
  const from = thing(b, bond.from)!, to = thing(b, bond.to)!, { d, ends, mid, turn } = pipe(flat[from.id] ?? b.flat[from.id]!, from.kind, flat[to.id] ?? b.flat[to.id]!, to.kind, between(b, flat, from.id, to.id));
  const sign = label ? signpost(label, turn) : '', wide = [...sign.replace(/\p{M}/gu, '')].length * 9.4 + 20;
  // What runs through a pipe goes the way the words do. "Needs" is the exception: what is needed flows back.
  return (
    <g class={`pipe${picked ? ' picked' : ''}${lit ? ' lit' : ''}`} data-id={bond.id} role="img" aria-label={says}>
      <path class="wall" d={d} /><path class="fluid" d={d} /><path class="light" d={d} />
      {lit && <path class="runs" d={d} style={bond.means === 'needs' ? { animationDirection: 'reverse' } : undefined} />}
      <path class="rings" d={ends[0]} /><path class="rings" d={ends[1]} />
      {sign ? <g transform={`translate(${mid.x} ${mid.y})`}><rect x={-wide / 2} y={-14} width={wide} height={28} rx={14} /><text>{sign}</text></g>
        : bond.means === 'then' && <path class="way" d="M-6-7 5 0-6 7" transform={`translate(${mid.x} ${mid.y}) rotate(${turn})`} />}
      <path class="touch" d={d} />
    </g>
  );
}
