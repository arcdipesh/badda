import { useSignal } from '@preact/signals';
import { useEffect, useRef } from 'preact/hooks';
import { mathText, type AlgebraAnswer, type AlgebraOp, type MathNode, type ToolViewProps } from '@badda/core';
import { CopyIcon, DoneIcon } from '@badda/ui';
import { Formula } from './math';
import { MatrixView } from './matrix';
import { HINTS, NOTES, OPS, PROBLEMS, RULES, TEXT } from './words';

/** What each key shows and what it types. */
const KEYS: [string, string][] = [['x²', '^2'], ['xⁿ', '^'], ['√', 'sqrt('], ['(', '('], [')', ')'], ['/', '/'], ['=', '='], ['π', 'pi'], ['∞', 'inf'], ['sin', 'sin '], ['cos', 'cos '], ['tan', 'tan '], ['ln', 'ln '], ['eˣ', 'e^']];
const C: MathNode = { k: 'sym', name: 'C' };

export function View(props: ToolViewProps) {
  const matrix = useSignal(!!props.slots.matrix);
  return (
    <>
      <div class="pair" role="group" aria-label={TEXT.kind[props.lang]}>
        <button type="button" aria-pressed={!matrix.value} onClick={() => (matrix.value = false)}>{TEXT.formula[props.lang]}</button>
        <button type="button" aria-pressed={matrix.value} onClick={() => (matrix.value = true)}>{TEXT.matrix[props.lang]}</button>
      </div>
      {matrix.value ? <MatrixView {...props} /> : <FormulaView {...props} />}
    </>
  );
}

function FormulaView({ slots, ctx, lang }: ToolViewProps) {
  const slot = (name: string) => useSignal(String(slots[name] ?? ''));
  const op = useSignal<AlgebraOp>(typeof slots.op === 'string' && slots.op in OPS ? slots.op as AlgebraOp : 'solve');
  const text = slot('text'), from = slot('from'), to = slot('to'), at = slot('at');
  const answer = useSignal<AlgebraAnswer | null>(null);
  const engine = useSignal('');
  const copied = useSignal(false);
  /** The keys stay out of the way until someone types. */
  const typing = useSignal(!slots.text);
  const last = useRef<{ box: HTMLInputElement; signal: typeof text } | null>(null);
  const main = useRef<HTMLInputElement>(null);

  useEffect(() => {
    copied.value = false;
    if (!text.value.trim() || (op.value === 'limit' && !at.value.trim())) {
      answer.value = null;
      return;
    }
    const task = { op: op.value, text: text.value, from: from.value, to: to.value, at: at.value };
    let stale = false;
    // Wait for a pause in the typing.
    const timer = setTimeout(() => void ctx.engines.run('algebra', task).then((r) => { if (!stale) { answer.value = r.value; engine.value = r.engine.name; } }), answer.value ? 250 : 0);
    return () => { stale = true; clearTimeout(timer); };
  }, [op.value, text.value, from.value, to.value, at.value]);

  function type(what: string) {
    const { box, signal } = last.current ?? { box: main.current!, signal: text };
    const [a, b] = [box.selectionStart ?? box.value.length, box.selectionEnd ?? box.value.length];
    signal.value = box.value = box.value.slice(0, a) + what + box.value.slice(b);
    box.focus();
    box.setSelectionRange(a + what.length, a + what.length);
  }
  const field = (label: string, signal: typeof text, wide = false) => (
    <label class={wide ? 'field wide' : 'field'}>
      <span>{label}</span>
      <input
        type="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck={false} value={signal.value} ref={wide ? main : undefined}
        onFocus={(e) => { last.current = { box: e.currentTarget, signal }; typing.value = true; }} onInput={(e) => (signal.value = e.currentTarget.value)}
      />
    </label>
  );

  const shown = answer.value;
  const results = shown?.ok ? shown.answer.map((a) => (shown.note === 'plus-c' ? { k: 'sum' as const, of: [...(a.k === 'sum' ? a.of : [a]), C] } : a)) : [];
  return (
    <>
      <div class="fields">
        <label class="field">
          <span>{TEXT.task[lang]}</span>
          <select value={op.value} onChange={(e) => (op.value = e.currentTarget.value as AlgebraOp)}>
            {(Object.keys(OPS) as AlgebraOp[]).map((o) => <option key={o} value={o}>{OPS[o][lang]}</option>)}
          </select>
        </label>
        {field((op.value === 'solve' ? TEXT.equation : TEXT.formula)[lang], text, true)}
        {op.value === 'integrate' && field(TEXT.from[lang], from)}
        {op.value === 'integrate' && field(TEXT.to[lang], to)}
        {op.value === 'limit' && field(TEXT.at[lang], at)}
      </div>
      {typing.value && <div class="keys" role="group" aria-label={TEXT.keys[lang]}>
        {/* Keep the cursor, and the phone's keyboard, where they are. */}
        {KEYS.map(([face, what]) => <button key={face} type="button" onPointerDown={(e) => e.preventDefault()} onClick={() => type(what)}>{face}</button>)}
      </div>}
      {!text.value.trim() && (
        <>
          <div class="actions"><button type="button" onClick={() => { text.value = HINTS[op.value]; if (op.value === 'limit') at.value = '0'; }}>{TEXT.try[lang]} {HINTS[op.value]}</button></div>
          {op.value === 'solve' && <p class="note">{TEXT.several[lang]}</p>}
        </>
      )}
      {shown && !shown.ok && <p class="problem" role="status">{PROBLEMS[shown.reason][lang]}</p>}
      {shown?.ok && (
        <>
          <output class="answer formula">
            {results.map((a, i) => (
              <span class="result" key={i}>
                <Formula e={a} />
                {shown.approx[i] && shown.note !== 'numeric' && <small>≈ {shown.approx[i]!.replace('-', '−')}</small>}
              </span>
            ))}
            {!results.length && shown.note && <span class="nothing">{NOTES[shown.note][lang]}</span>}
          </output>
          {results.length > 0 && shown.note && <p class="note">{NOTES[shown.note][lang]}</p>}
          <h2>{TEXT.read[lang]}</h2>
          <Formula e={shown.problem} />
          {shown.steps.length > 0 && (
            <>
              <h2>{TEXT.steps[lang]}</h2>
              <ol class="steps">
                {shown.steps.map((s, i) => <li key={i}>{RULES[s.rule]?.[lang]}<Formula e={s.math} /></li>)}
              </ol>
            </>
          )}
          <dl class="facts"><div><dt>{TEXT.engine[lang]}</dt><dd>{engine.value}</dd></div></dl>
          {results.length > 0 && (
            <div class="actions">
              <button type="button" onClick={async () => { await ctx.platform.copy(results.map(mathText).join('\n')); copied.value = true; }}>
                {copied.value ? <DoneIcon /> : <CopyIcon />}{(copied.value ? TEXT.copied : TEXT.copy)[lang]}
              </button>
            </div>
          )}
        </>
      )}
    </>
  );
}
