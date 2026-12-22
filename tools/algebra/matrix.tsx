import { useSignal, type Signal } from '@preact/signals';
import { useEffect } from 'preact/hooks';
import { mathText, type Localized, type MathNode, type MatrixAnswer, type MatrixGrid, type MatrixOp, type ToolViewProps } from '@badda/core';
import { CopyIcon, DoneIcon } from '@badda/ui';
import { Formula, Part } from './math';
import { readGrid } from './matrix-read';
import { TEXT as WORDS } from './words';

const OPS: Record<MatrixOp, Localized> = {
  determinant: { en: 'Determinant', ne: 'डिटरमिनान्ट' }, inverse: { en: 'Inverse', ne: 'इन्भर्स' }, solve: { en: 'Solve A x = b', ne: 'A x = b हल गर' },
  multiply: { en: 'A × B', ne: 'A × B' }, add: { en: 'A + B', ne: 'A + B' }, subtract: { en: 'A − B', ne: 'A − B' },
  transpose: { en: 'Transpose', ne: 'ट्रान्सपोज' }, rank: { en: 'Rank', ne: 'र्‍याङ्क' }, eigen: { en: 'Eigenvalues and vectors', ne: 'आइगन मान र भेक्टर' },
};
const TEXT = {
  rows: { en: 'Rows of A', ne: 'A का पङ्क्ति' }, columns: { en: 'Columns of A', ne: 'A का स्तम्भ' }, size: { en: 'Size of A', ne: 'A को साइज' }, wide: { en: 'Columns of B', ne: 'B का स्तम्भ' },
  cell: { en: '{m}, row {i}, column {j}', ne: '{m}, पङ्क्ति {i}, स्तम्भ {j}' },
  hint: { en: 'Whole numbers, decimals or fractions such as -3/4. An empty box is 0. You can paste a block from Excel into the first box.', ne: 'पूर्णाङ्क, दशमलव वा -3/4 जस्तो भिन्न। खाली कोठा 0 हो। Excel को भाग पहिलो कोठामा टाँस्न मिल्छ।' },
  example: { en: 'Fill in an example', ne: 'उदाहरण भर' },
} satisfies Record<string, Localized>;
const RULES: Record<string, Localized> = {
  rows: { en: 'Row operation:', ne: 'पङ्क्ति क्रिया:' },
  'ad-bc': { en: 'For two rows: down one diagonal, minus the other.', ne: 'दुई पङ्क्ति भए: एउटा विकर्णको गुणन, घटाउ अर्को।' },
  minor: { en: 'Cover the row and column of this number, and work out the four that are left:', ne: 'यो संख्याको पङ्क्ति र स्तम्भ छोप। बाँकी चारबाट:' },
  'expand-row': { en: 'Add up along the first row, with signs +, −, +.', ne: 'पहिलो पङ्क्तिमा +, −, + चिन्हले जोड।' },
  'zero-row': { en: 'A row turned into zeros, so the determinant is 0.', ne: 'एउटा पङ्क्ति शून्य भयो, त्यसैले डिटरमिनान्ट 0 हो।' },
  diagonal: { en: 'Below the diagonal all is 0, so multiply the diagonal. Each swap of rows changes the sign.', ne: 'विकर्णमुनि सबै 0 छ, त्यसैले विकर्ण गुणन गर। पङ्क्ति साट्दा हरेक पटक चिन्ह बदलिन्छ।' },
  beside: { en: 'Write the identity matrix beside A. Then turn A into the identity.', ne: 'A को छेउमा एकाइ म्याट्रिक्स लेख। अनि A लाई एकाइ बनाऊ।' },
  'beside-b': { en: 'Write b beside A.', ne: 'A को छेउमा b लेख।' },
  'row-column': { en: 'Row of A times column of B:', ne: 'A को पङ्क्ति × B को स्तम्भ:' },
  characteristic: { en: 'The determinant of λI − A must be 0:', ne: 'λI − A को डिटरमिनान्ट 0 हुनुपर्छ:' },
};
const NOTES: Record<NonNullable<Extract<MatrixAnswer, { ok: true }>['note']>, Localized> = {
  'no-inverse': { en: 'It has no inverse, because a row turns into zeros.', ne: 'यसको इन्भर्स छैन, किनभने एउटा पङ्क्ति शून्य हुन्छ।' },
  'no-solution': { en: 'There is no solution: one row says that 0 equals something else.', ne: 'हल छैन: एउटा पङ्क्तिले 0 अर्कै संख्याबराबर भन्छ।' },
  endless: { en: 'Endless solutions. Choose any value for the free letters.', ne: 'अनगिन्ती हल छन्। खुला अक्षरको मान जे राखे पनि हुन्छ।' },
  'no-vectors': { en: 'Vectors are given for whole numbers and fractions only.', ne: 'भेक्टर पूर्णाङ्क र भिन्न आइगन मानका लागि मात्र दिइन्छ।' },
};
const PROBLEMS: Record<Extract<MatrixAnswer, { ok: false }>['reason'], Localized> = {
  number: { en: 'One of the boxes is not a number.', ne: 'कुनै कोठामा संख्या छैन।' }, square: { en: 'This needs as many rows as columns.', ne: 'यसका लागि पङ्क्ति र स्तम्भ बराबर चाहिन्छ।' },
  'same-size': { en: 'A and B must have the same size.', ne: 'A र B को साइज एउटै हुनुपर्छ।' }, 'inner-size': { en: 'B needs as many rows as A has columns.', ne: 'A का स्तम्भ जति B का पङ्क्ति चाहिन्छ।' },
  'one-column': { en: 'b needs one column, as long as A.', ne: 'b मा A जति लामो एउटै स्तम्भ चाहिन्छ।' }, 'too-big': { en: 'Badda finds eigenvalues up to 3 × 3.', ne: 'आइगन मान 3 × 3 सम्म मात्र निकालिन्छ।' },
  'too-hard': { en: "Badda can't do this one.", ne: 'यो चाहिँ Badda ले सकेन।' },
};
const SQUARE: MatrixOp[] = ['determinant', 'inverse', 'eigen'];
const MOST = 5;
const EXAMPLE = [['2', '1', '-1', '3', '1'], ['-3', '-1', '2', '1', '0'], ['-2', '1', '2', '1', '4'], ['1', '0', '3', '2', '1'], ['2', '5', '1', '0', '1']];

/** Square brackets around the numbers, and a line inside for [A | B]. */
function Grid({ e: { cells, bar } }: { e: MatrixGrid }) {
  return (
    <div class="grid matrix">
      <table>
        <tbody>
          {cells.map((r, i) => <tr key={i}>{r.map((x, j) => <td key={j} class={j === bar ? 'bar' : undefined}><math><Part e={x} /></math></td>)}</tr>)}
        </tbody>
      </table>
    </div>
  );
}
const lines = (cells: MathNode[][]) => cells.map((r) => r.map(mathText).join('\t')).join('\n');

export function MatrixView({ slots, ctx, lang }: ToolViewProps) {
  const given = typeof slots.grid === 'string' ? JSON.parse(slots.grid) as string[][] : null;
  const op = useSignal<MatrixOp>(slots.matrix as MatrixOp in OPS ? slots.matrix as MatrixOp : 'determinant');
  const rows = useSignal(given?.length ?? 3), columns = useSignal(given?.[0]!.length ?? 3), wide = useSignal(2);
  const blank = () => Array.from({ length: MOST }, () => Array.from({ length: MOST }, () => ''));
  const a = useSignal(blank().map((r, i) => r.map((_, j) => given?.[i]?.[j] ?? ''))), b = useSignal(blank());
  const answer = useSignal<MatrixAnswer | null>(null);
  const copied = useSignal(false);

  const square = SQUARE.includes(op.value), two = !square && op.value !== 'transpose' && op.value !== 'rank';
  const m = rows.value, n = square ? m : columns.value;
  const [p, q] = op.value === 'multiply' ? [n, wide.value] : op.value === 'solve' ? [m, 1] : [m, n];
  const cut = (g: string[][], r: number, c: number) => g.slice(0, r).map((line) => line.slice(0, c));
  const [first, second] = [cut(a.value, m, n), two ? cut(b.value, p, q) : undefined];
  const typed = first.flat().some((t) => t.trim()) && (!second || second.flat().some((t) => t.trim()));
  const key = JSON.stringify([op.value, first, second]);

  useEffect(() => {
    copied.value = false;
    if (!typed) return void (answer.value = null);
    let stale = false;
    const timer = setTimeout(() => void ctx.engines.run('matrix', { op: op.value, a: first, b: second }).then((r) => { if (!stale) answer.value = r.value; }), answer.value ? 250 : 0);
    return () => { stale = true; clearTimeout(timer); };
  }, [key]);

  const pick = (label: Localized, signal: Signal<number>) => (
    <label class="field"><span>{label[lang]}</span>
      <select value={signal.value} onChange={(e) => (signal.value = Number(e.currentTarget.value))}>{Array.from({ length: MOST }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}</select>
    </label>
  );
  const boxes = (name: string, signal: Signal<string[][]>, r: number, c: number) => (
    <fieldset class="cells" style={{ gridTemplateColumns: `repeat(${c}, minmax(0, ${c === 1 ? '6rem' : '1fr'}))` }}>
      <legend>{name}</legend>
      {cut(signal.value, r, c).flatMap((line, i) => line.map((text, j) => (
        <input
          key={`${i} ${j}`} type="text" value={text} placeholder="0" autocomplete="off" spellcheck={false}
          aria-label={TEXT.cell[lang].replace('{m}', name).replace('{i}', String(i + 1)).replace('{j}', String(j + 1))}
          onInput={(e) => { const t = e.currentTarget.value; signal.value = signal.value.map((l, k) => (k === i ? l.map((x, z) => (z === j ? t : x)) : l)); }}
          onPaste={(e) => {
            const block = readGrid(e.clipboardData?.getData('text') ?? '');
            if (!block || (block.length === 1 && block[0]!.length === 1)) return;
            e.preventDefault();
            signal.value = blank().map((l, k) => l.map((_, z) => block[k]?.[z] ?? ''));
            if (signal === a) [rows.value, columns.value] = [block.length, block[0]!.length];
          }}
        />
      )))}
    </fieldset>
  );
  const got = answer.value;
  const copyText = got?.ok ? [got.number && mathText(got.number), got.grid && op.value !== 'rank' && lines(got.grid.cells), ...(got.values ?? []).map(mathText), ...(got.eigen ?? []).map((e) => mathText(e.value))].filter(Boolean).join('\n') : '';

  return (
    <>
      <div class="fields">
        <label class="field wide"><span>{WORDS.task[lang]}</span>
          <select value={op.value} onChange={(e) => (op.value = e.currentTarget.value as MatrixOp)}>{(Object.keys(OPS) as MatrixOp[]).map((o) => <option key={o} value={o}>{OPS[o][lang]}</option>)}</select>
        </label>
        {square ? pick(TEXT.size, rows) : <>{pick(TEXT.rows, rows)}{pick(TEXT.columns, columns)}</>}
        {op.value === 'multiply' && pick(TEXT.wide, wide)}
      </div>
      {boxes('A', a, m, n)}
      {two && boxes(op.value === 'solve' ? 'b' : 'B', b, p, q)}
      {!typed && (
        <>
          <div class="actions"><button type="button" onClick={() => { a.value = EXAMPLE; b.value = [['8'], ['-11'], ['-3'], ['2'], ['1']].map((r, i) => [r[0]!, ...EXAMPLE[i]!.slice(1)]); }}>{TEXT.example[lang]}</button></div>
          <p class="note">{TEXT.hint[lang]}</p>
        </>
      )}
      {got && !got.ok && <p class="problem" role="status">{PROBLEMS[got.reason][lang]}</p>}
      {got?.ok && (
        <>
          <output class="answer formula">
            {got.number && <span class="result"><Formula e={got.number} /></span>}
            {got.values?.map((v, i) => <span key={i} class="result"><Formula e={v} /></span>)}
            {got.grid && op.value !== 'rank' && <Grid e={got.grid} />}
            {got.eigen?.map((e, i) => (
              <span key={i} class="result pairs">
                <Formula e={{ k: 'eq', left: { k: 'sym', name: 'λ' }, right: e.value }} />
                {e.about !== undefined && <small>≈ {String(e.about).replace('-', '−')}</small>}
                {e.vectors.map((v, k) => <Grid key={k} e={{ cells: v.map((x) => [x]) }} />)}
              </span>
            ))}
            {got.note && !got.number && !got.grid && !got.values && !got.eigen && <span class="nothing">{NOTES[got.note][lang]}</span>}
          </output>
          {got.note && (got.values || got.eigen) && <p class="note">{NOTES[got.note][lang]}</p>}
          {got.steps.length > 0 && (
            <>
              <h2>{WORDS.steps[lang]}</h2>
              <ol class="steps">
                {got.steps.map((s, i) => <li key={i}>{RULES[s.rule]?.[lang]} {s.rule !== 'diagonal' && s.ops?.map((o) => <b key={o} class="op">{o}</b>)}{s.grid && <Grid e={s.grid} />}{s.math && <Formula e={s.math} />}</li>)}
              </ol>
            </>
          )}
          {copyText && (
            <div class="actions">
              <button type="button" onClick={async () => { await ctx.platform.copy(copyText); copied.value = true; }}>{copied.value ? <DoneIcon /> : <CopyIcon />}{(copied.value ? WORDS.copied : WORDS.copy)[lang]}</button>
            </div>
          )}
        </>
      )}
    </>
  );
}
