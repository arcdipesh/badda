import { useSignal } from '@preact/signals';
import { useEffect } from 'preact/hooks';
import { groupDigits, type ArithmeticAnswer, type Localized, type ToolViewProps } from '@badda/core';
import { toExpression } from './read';

const TEXT = {
  sum: { en: 'Sum', ne: 'हिसाब' },
  hint: { en: 'Try 1 lakh ko 13%, sqrt 2 or (4 + 5) * 3', ne: '1 लाख को 13%, sqrt 2 वा (4 + 5) * 3 लेखेर हेर' },
  about: { en: 'rounded to 12 places', ne: '१२ दशमलवसम्म' },
  fraction: { en: 'As a fraction', ne: 'भिन्नमा' },
  read: { en: 'Badda read it as', ne: 'Badda ले यसरी बुझ्यो' },
  engine: { en: 'Engine', ne: 'इन्जिन' },
  syntax: { en: "That isn't a complete sum. Check the signs and brackets.", ne: 'हिसाब पूरा भएन। चिन्ह र कोष्ठक हेर।' },
  'divide-by-zero': { en: 'Nothing can be divided by zero.', ne: 'शून्यले भाग गर्न मिल्दैन।' },
  'too-big': { en: 'That number is too big to show.', ne: 'यो संख्या धेरै नै ठूलो भयो।' },
  'no-answer': { en: 'That has no real-number answer here.', ne: 'यसको उत्तर निकाल्न मिल्दैन।' },
} satisfies Record<string, Localized>;

export function View({ slots, ctx, lang }: ToolViewProps) {
  const text = useSignal(String(slots.expression ?? ''));
  const answer = useSignal<{ value: ArithmeticAnswer; engine: string; expression: string } | null>(null);

  useEffect(() => {
    const typed = text.value;
    if (!typed.trim()) {
      answer.value = null;
      return;
    }
    const expression = toExpression(typed);
    if (!expression) {
      answer.value = { value: { ok: false, reason: 'syntax' }, engine: '', expression: '' };
      return;
    }
    void ctx.engines.run('arithmetic', { expression }).then((result) => {
      if (text.value === typed) answer.value = { value: result.value, engine: result.engine.name, expression };
    });
  }, [text.value]);

  const shown = answer.value;
  return (
    <>
      <div class="fields">
        <label class="field">
          <span>{TEXT.sum[lang]}</span>
          <input type="text" autocomplete="off" value={text.value} onInput={(e) => (text.value = e.currentTarget.value)} />
        </label>
      </div>
      {!shown && <p class="note">{TEXT.hint[lang]}</p>}
      {shown && !shown.value.ok && <p class="problem" role="status">{TEXT[shown.value.reason][lang]}</p>}
      {shown?.value.ok && (
        <>
          <output class="answer">
            {groupDigits(shown.value.decimal)} {!shown.value.exact && <small>{TEXT.about[lang]}</small>}
          </output>
          <dl class="facts">
            {shown.value.fraction && <div><dt>{TEXT.fraction[lang]}</dt><dd>{shown.value.fraction}</dd></div>}
            <div><dt>{TEXT.read[lang]}</dt><dd>{shown.expression.replace(/\d+/g, (n, at: number, all: string) => (all[at - 1] === '.' ? n : groupDigits(n))).replaceAll('*', '×').replaceAll('/', '÷')}</dd></div>
            <div><dt>{TEXT.engine[lang]}</dt><dd>{shown.engine}</dd></div>
          </dl>
        </>
      )}
    </>
  );
}
