import { useSignal } from '@preact/signals';
import type { ComponentChildren } from 'preact';

const W = 360;
/** Something a finger, mouse or arrow key can land on. */
interface Mark { x: number; y: number; label: string }

/** Round numbers across a range: 0, 20, 40… */
export function ticks(lo: number, hi: number, about = 5): number[] {
  if (!(hi > lo)) return [lo];
  const rough = (hi - lo) / about, ten = 10 ** Math.floor(Math.log10(rough)), step = [1, 2, 2.5, 5, 10].map((m) => m * ten).find((s) => s >= rough * 0.999)!;
  const out = [];
  for (let k = Math.ceil(lo / step - 1e-9); k * step <= hi + step * 1e-9; k++) out.push(Number((k * step).toPrecision(12)));
  return out;
}
export const short = (v: number) => (Math.abs(v) >= 1e5 ? v.toLocaleString('en', { notation: 'compact', maximumFractionDigits: 2 }) : String(Number(v.toPrecision(6)))).replace('-', '−');
const cutName = (name: string, most: number) => (name.length > most ? `${name.slice(0, most - 1)}…` : name);

/** The frame every chart shares: a title, one tooltip, and arrow keys that walk through the marks. */
function Frame({ title, height, marks, legend, children }: { title: string; height: number; marks: Mark[]; legend?: ComponentChildren; children: ComponentChildren }) {
  const at = useSignal<number | null>(null);
  const near = (e: PointerEvent) => {
    const box = (e.currentTarget as SVGElement).getBoundingClientRect(), k = W / box.width, [x, y] = [(e.clientX - box.left) * k, (e.clientY - box.top) * k];
    let best = -1, gap = Infinity;
    marks.forEach((m, i) => { const d = Math.hypot(m.x - x, m.y - y); if (d < gap) [best, gap] = [i, d]; });
    at.value = best < 0 ? null : best;
  };
  const key = (e: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (e.key === 'Escape') at.value = null;
    if (!step || !marks.length) return;
    e.preventDefault();
    at.value = ((at.value ?? (step > 0 ? -1 : 0)) + step + marks.length) % marks.length;
  };
  const m = at.value === null ? undefined : marks[at.value];
  return (
    <figure class="chart">
      <figcaption>{title}</figcaption>
      {legend}
      <div class="plot">
        <svg
          viewBox={`0 0 ${W} ${height}`} tabindex={0} role="img" aria-label={title}
          onPointerMove={near} onPointerDown={near} onPointerLeave={(e) => { if (e.pointerType === 'mouse') at.value = null; }} onKeyDown={key} onBlur={() => (at.value = null)}
        >
          {children}
          {m && <circle class="here" cx={m.x} cy={m.y} r="7" />}
        </svg>
        {m && <span class="tip" role="status" style={{ left: `${Math.min(82, Math.max(18, (m.x / W) * 100))}%`, top: `${(m.y / height) * 100}%` }}>{m.label}</span>}
      </div>
    </figure>
  );
}

export function Histogram({ x, name, title }: { x: number[]; name: string; title: string }) {
  const lo = x.reduce((a, b) => Math.min(a, b)), hi = x.reduce((a, b) => Math.max(a, b));
  const H = 210, left = 34, right = 8, base = H - 36, top = 8;
  // Whole numbers with few values get a bar each; the rest get round-numbered bins.
  const each = x.every(Number.isInteger) && hi - lo <= 12;
  const marks_ = ticks(lo, hi, Math.min(12, Math.ceil(Math.log2(x.length) + 1))), step = each ? 1 : marks_.length > 1 ? marks_[1]! - marks_[0]! : 1;
  const start = each ? lo - 0.5 : Math.floor(lo / step + 1e-9) * step, count = Math.max(1, each ? hi - lo + 1 : Math.floor((hi - start) / step + 1e-9) + 1);
  const bins = Array<number>(count).fill(0);
  x.forEach((v) => { bins[Math.min(count - 1, Math.floor((v - start) / step + 1e-9))]! += 1; });
  const most = Math.max(...bins), up = ticks(0, most, 4).filter(Number.isInteger), roof = Math.max(most, up.at(-1)!);
  const wide = (W - left - right) / count, X = (i: number) => left + i * wide, Y = (v: number) => base - (v / roof) * (base - top);
  const edge = (i: number) => Number((start + i * step).toPrecision(12)), every = Math.ceil((count + 1) / 7);
  const marks = bins.map((b, i) => ({ x: X(i) + wide / 2, y: Y(b), label: `${each ? short(edge(i) + 0.5) : `${short(edge(i))} – ${short(edge(i + 1))}`}: ${b}` }));
  return (
    <Frame title={title} height={H} marks={marks}>
      {up.map((v) => <g key={v}><line class="grid" x1={left} x2={W - right} y1={Y(v)} y2={Y(v)} /><text x={left - 6} y={Y(v) + 4} text-anchor="end">{v}</text></g>)}
      {bins.map((b, i) => b > 0 && <path key={i} class="mark" d={bar(X(i) + 1, Y(b), wide - 2, base - Y(b))} />)}
      {Array.from({ length: each ? count : count + 1 }, (_, i) => i % every === 0 && <text key={i} x={X(i) + (each ? wide / 2 : 0)} y={base + 16} text-anchor="middle">{short(each ? edge(i) + 0.5 : edge(i))}</text>)}
      <text class="axis" x={(left + W - right) / 2} y={H - 4} text-anchor="middle">{cutName(name, 40)}</text>
    </Frame>
  );
}
/** A column with rounded top corners. */
const bar = (x: number, y: number, w: number, h: number) => { const r = Math.min(4, w / 2, h); return `M${x} ${y + h}V${y + r}Q${x} ${y} ${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h}Z`; };

/** Every value as a dot, with each group's average and its range. */
export function Groups({ groups, title, name, words }: { groups: { name: string; x: number[]; mean: number; low?: number; high?: number }[]; title: string; name: string; words: { each: string; average: string } }) {
  const row = 46, top = 6, left = 96, right = 14, H = top + groups.length * row + 38, base = top + groups.length * row;
  const ends = groups.flatMap((g) => [...(g.low === undefined ? [] : [g.low, g.high!]), g.mean, g.x.reduce((a, b) => Math.min(a, b)), g.x.reduce((a, b) => Math.max(a, b))]);
  const lo = Math.min(...ends), hi = Math.max(...ends), pad = (hi - lo || 1) * 0.03, X = (v: number) => left + ((v - lo + pad) / (hi - lo + 2 * pad)) * (W - left - right);
  const marks = groups.map((g, i) => ({ x: X(g.mean), y: top + i * row + row / 2, label: `${g.name}: ${short(Number(g.mean.toPrecision(4)))}${g.low === undefined ? '' : ` (${short(Number(g.low.toPrecision(4)))} – ${short(Number(g.high!.toPrecision(4)))})`}` }));
  return (
    <Frame title={title} height={H} marks={marks} legend={<p class="legend"><span><i class="dot" />{words.each}</span><span><i class="mean" />{words.average}</span></p>}>
      {ticks(lo, hi, 4).map((v) => <g key={v}><line class="grid" x1={X(v)} x2={X(v)} y1={top} y2={base} /><text x={X(v)} y={base + 16} text-anchor="middle">{short(v)}</text></g>)}
      {groups.map((g, i) => {
        const y = top + i * row + row / 2;
        return (
          <g key={i}>
            <text class="name" x={left - 10} y={y + 4} text-anchor="end">{cutName(g.name, 12)}</text>
            {/* A fixed up-and-down shift keeps equal values from hiding each other. */}
            {g.x.slice(0, 400).map((v, k) => <circle key={k} class="mark faint" cx={X(v)} cy={y + (((k * 7) % 11) - 5) * 1.5} r="4" />)}
            {g.low !== undefined && <line class="range" x1={X(g.low)} x2={X(g.high!)} y1={y} y2={y} />}
            <circle class="middle" cx={X(g.mean)} cy={y} r="6" />
          </g>
        );
      })}
      <text class="axis" x={(left + W - right) / 2} y={H - 4} text-anchor="middle">{cutName(name, 40)}</text>
    </Frame>
  );
}

/** One line for each group, named where it ends. Lines that are not side by side are the point of it. */
export function Lines({ across, series, title, name }: { across: string[]; series: { name: string; values: number[] }[]; title: string; name: string }) {
  const H = 230, left = 46, right = 92, top = 14, base = H - 40, all = series.flatMap((s) => s.values);
  const low = Math.min(...all), high = Math.max(...all), pad = (high - low || 1) * 0.08, Y = (v: number) => base - ((v - low + pad) / (high - low + 2 * pad)) * (base - top);
  const X = (i: number) => left + 14 + (across.length > 1 ? i / (across.length - 1) : 0.5) * (W - left - right - 28), step = (W - left - right) / across.length;
  // Names that would sit on each other are pushed down.
  let last = -Infinity;
  const places = new Map(series.map((s, i) => ({ i, y: Y(s.values.at(-1)!) })).sort((a, b) => a.y - b.y).map(({ i, y }) => [i, (last = Math.max(y, last + 14))]));
  const over = Math.max(0, last - base);
  const marks = series.flatMap((s) => s.values.map((v, i) => ({ x: X(i), y: Y(v), label: `${across[i]}, ${s.name}: ${short(Number(v.toPrecision(4)))}` })));
  return (
    <Frame title={title} height={H} marks={marks}>
      {ticks(low - pad, high + pad, 4).map((v) => <g key={v}><line class="grid" x1={left} x2={W - right} y1={Y(v)} y2={Y(v)} /><text x={left - 6} y={Y(v) + 4} text-anchor="end">{short(v)}</text></g>)}
      {across.map((a, i) => <text key={i} x={X(i)} y={base + 16} text-anchor="middle">{cutName(a, Math.max(3, Math.floor(step / 7)))}</text>)}
      {series.map((s, k) => (
        <g key={k}>
          <path class={`line dash${k}`} d={`M${s.values.map((v, i) => `${X(i)} ${Y(v)}`).join('L')}`} />
          {s.values.map((v, i) => <circle key={i} class="mark ring" cx={X(i)} cy={Y(v)} r="4.5" />)}
          <text class="name" x={X(across.length - 1) + 12} y={places.get(k)! - over + 4}>{cutName(s.name, 12)}</text>
        </g>
      ))}
      <text class="axis" x={(left + W - right) / 2} y={H - 4} text-anchor="middle">{cutName(name, 34)}</text>
    </Frame>
  );
}

export function Scatter({ x, y, names, line, title }: { x: number[]; y: number[]; names: [string, string]; line: [number, number]; title: string }) {
  const H = 260, left = 46, right = 12, top = 10, base = H - 38;
  const ends = (v: number[]) => { const lo = v.reduce((a, b) => Math.min(a, b)), hi = v.reduce((a, b) => Math.max(a, b)), p = (hi - lo || 1) * 0.05; return [lo - p, hi + p] as const; };
  const [x0, x1] = ends(x), [y0, y1] = ends(y), X = (v: number) => left + ((v - x0) / (x1 - x0)) * (W - left - right), Y = (v: number) => base - ((v - y0) / (y1 - y0)) * (base - top);
  const shown = x.slice(0, 1500), marks = shown.map((v, i) => ({ x: X(v), y: Y(y[i]!), label: `${short(v)}, ${short(y[i]!)}` }));
  // The line stops where it would leave the plot.
  const [b, m] = line, inside = (v: number) => Math.min(y1, Math.max(y0, b + m * v));
  const from = m ? Math.max(x0, Math.min((y0 - b) / m, (y1 - b) / m)) : x0, to = m ? Math.min(x1, Math.max((y0 - b) / m, (y1 - b) / m)) : x1;
  return (
    <Frame title={title} height={H} marks={marks}>
      {ticks(y0, y1, 4).map((v) => <g key={v}><line class="grid" x1={left} x2={W - right} y1={Y(v)} y2={Y(v)} /><text x={left - 6} y={Y(v) + 4} text-anchor="end">{short(v)}</text></g>)}
      {ticks(x0, x1, 5).map((v) => <text key={v} x={X(v)} y={base + 16} text-anchor="middle">{short(v)}</text>)}
      {marks.map((k, i) => <circle key={i} class="mark ring" cx={k.x} cy={k.y} r="4.5" />)}
      <line class="fit" x1={X(from)} y1={Y(inside(from))} x2={X(to)} y2={Y(inside(to))} />
      <text class="axis" x={(left + W - right) / 2} y={H - 4} text-anchor="middle">{cutName(names[0], 40)}</text>
    </Frame>
  );
}

/** Ranked bars, longest first, with the number at the tip. */
export function Bars({ rows, title, top: full }: { rows: { name: string; value: number }[]; title: string; top: number }) {
  const row = 44, H = rows.length * row + 4, room = W - 52, wide = (v: number) => (v / full) * room;
  const marks = rows.map((r, i) => ({ x: wide(r.value), y: i * row + 30, label: `${r.name}: ${r.value.toFixed(3)}` }));
  return (
    <Frame title={title} height={H} marks={marks}>
      {rows.map((r, i) => {
        const y = i * row, w = wide(r.value);
        return (
          <g key={i}>
            <text class="name" x="0" y={y + 15}>{cutName(r.name, 46)}</text>
            <path class="mark" d={`M0 ${y + 22}H${Math.max(0, w - 4)}Q${w} ${y + 22} ${w} ${y + 26}V${y + 34}Q${w} ${y + 38} ${Math.max(0, w - 4)} ${y + 38}H0Z`} />
            <text class="value" x={w + 6} y={y + 35}>{r.value.toFixed(3)}</text>
          </g>
        );
      })}
    </Frame>
  );
}

/** A probability curve, or columns for whole numbers, with the asked-for part filled in. */
export function Curve({ points, from, to, whole, title }: { points: [number, number][]; from: number; to: number; whole: boolean; title: string }) {
  const H = 190, left = 10, right = 10, base = H - 24, top = 10, x0 = points[0]![0], x1 = points.at(-1)![0], most = Math.max(...points.map((p) => p[1]));
  const X = (v: number) => left + ((v - x0) / (x1 - x0 || 1)) * (W - left - right), Y = (v: number) => base - (v / most) * (base - top);
  const path = (list: [number, number][]) => list.map(([a, b], i) => `${i ? 'L' : 'M'}${X(a).toFixed(1)} ${Y(b).toFixed(1)}`).join('');
  const part = points.filter(([a]) => a >= from && a <= to), wide = Math.max(1, Math.min(24, (W - 20) / points.length - 2));
  return (
    <Frame title={title} height={H} marks={whole ? points.map(([a, b]) => ({ x: X(a), y: Y(b), label: `${a}: ${Number(b.toPrecision(3))}` })) : []}>
      {whole ? points.map(([a, b]) => <path key={a} class={a >= from && a <= to ? 'mark' : 'mark faint'} d={bar(X(a) - wide / 2, Y(b), wide, base - Y(b))} />) : (
        <>
          {part.length > 1 && <path class="area" d={`${path(part)}L${X(part.at(-1)![0])} ${base}L${X(part[0]![0])} ${base}Z`} />}
          <path class="curve" d={path(points)} />
        </>
      )}
      <line class="grid" x1={left} x2={W - right} y1={base} y2={base} />
      {ticks(x0, x1, 6).filter((v) => !whole || Number.isInteger(v)).map((v) => <text key={v} x={X(v)} y={base + 16} text-anchor="middle">{short(v)}</text>)}
    </Frame>
  );
}
