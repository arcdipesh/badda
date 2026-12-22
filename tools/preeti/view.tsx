import { useSignal } from '@preact/signals';
import { useEffect, useRef } from 'preact/hooks';
import type { Localized, ToolViewProps } from '@badda/core';
import { CopyIcon, DeleteIcon, DoneIcon } from '@badda/ui';

const TEXT = {
  paste: { en: 'Paste text in Preeti or Unicode', ne: 'प्रीति वा युनिकोडको अक्षर टाँस' },
  unicode: { en: 'In Unicode', ne: 'युनिकोडमा' },
  preeti: { en: 'In Preeti', ne: 'प्रीतिमा' },
  english: { en: 'English words inside Preeti text change too, because both use the same keys. Correct those by hand.', ne: 'प्रीतिभित्रका अंग्रेजी शब्द पनि बदलिन्छन्, किनभने दुवै उही कुञ्जीबाट लेखिन्छन्। ती आफैं सच्याऊ।' },
  font: { en: 'Paste it in Word and choose the Preeti font. Until then it looks like mixed-up English.', ne: 'Word मा टाँसेर Preeti फन्ट छान। त्यसअघि मिसमास अंग्रेजीजस्तो देखिन्छ।' },
  copy: { en: 'Copy', ne: 'कपी गर' },
  copied: { en: 'Copied', ne: 'कपी भयो' },
  clear: { en: 'Clear', ne: 'मेटाऊ' },
} satisfies Record<string, Localized>;

/** Unicode Nepali has letters of its own, so the text itself says which way to go. */
export const direction = (text: string): 'unicode' | 'preeti' => (/[ऀ-ॿ]/.test(text) ? 'preeti' : 'unicode');

export function View({ opened, ctx, lang, say }: ToolViewProps) {
  const text = useSignal('');
  const result = useSignal<{ to: 'unicode' | 'preeti'; text: string } | null>(null);
  const copied = useSignal(false);
  const latest = useRef(0);

  const change = async (next: string) => {
    text.value = next;
    copied.value = false;
    const mine = ++latest.current, to = direction(next);
    if (!next.trim()) return (result.value = null);
    try {
      const { value } = await ctx.engines.run('legacy-font', { text: next, to });
      if (mine === latest.current) result.value = { to, text: value };
    } catch {
      if (mine === latest.current) say('engine-failed');
    }
  };
  useEffect(() => { if (opened?.[0]) void opened[0].text().then(change); }, []);

  return (
    <>
      <div class="fields">
        <label class="field wide typing">
          <span>{TEXT.paste[lang]}</span>
          <textarea rows={5} value={text.value} placeholder="g]kfn" spellcheck={false} autocapitalize="off" autocomplete="off" {...{ autocorrect: 'off' }} onInput={(e) => void change(e.currentTarget.value)} />
        </label>
      </div>
      {result.value && (
        <>
          <h2>{TEXT[result.value.to][lang]}</h2>
          <p class="typed plain" lang={result.value.to === 'unicode' ? 'ne' : undefined}>{result.value.text}</p>
          <p class="quiet">{TEXT[result.value.to === 'unicode' ? 'english' : 'font'][lang]}</p>
          <div class="actions">
            <button class="main" onClick={() => void ctx.platform.copy(result.value!.text).then(() => (copied.value = true), () => say('copy-failed'))}>
              {copied.value ? <DoneIcon /> : <CopyIcon />}{TEXT[copied.value ? 'copied' : 'copy'][lang]}
            </button>
            <button onClick={() => void change('')}><DeleteIcon />{TEXT.clear[lang]}</button>
          </div>
        </>
      )}
    </>
  );
}
