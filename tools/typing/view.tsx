import { useSignal } from '@preact/signals';
import { useEffect, useRef } from 'preact/hooks';
import type { Localized, ToolViewProps, TypedPart } from '@badda/core';
import { CopyIcon, DeleteIcon, DoneIcon } from '@badda/ui';

const TEXT = {
  typed: { en: 'Type Nepali words in English letters', ne: 'नेपाली शब्द अंग्रेजी अक्षरमा लेख' },
  hint: { en: 'mero ghar kathmandu ma chha.', ne: 'mero ghar kathmandu ma chha.' },
  result: { en: 'In Nepali', ne: 'नेपालीमा' },
  tap: { en: 'Tap a word to change it. Badda remembers your choice on this device.', ne: 'शब्द थिचेर बदल। तिम्रो रोजाइ Badda यही डिभाइसमा सम्झिन्छ।' },
  choose: { en: 'Other spellings of', ne: 'यसका अरू हिज्जे:' },
  join: { en: 'Join endings to the word before: घर मा → घरमा', ne: 'विभक्ति जोडेर लेख: घर मा → घरमा' },
  copy: { en: 'Copy', ne: 'कपी गर' },
  copied: { en: 'Copied', ne: 'कपी भयो' },
  clear: { en: 'Clear', ne: 'मेटाऊ' },
} satisfies Record<string, Localized>;

const KEPT = 'typing.choices', MOST = 500;

export function View({ slots, ctx, lang, say }: ToolViewProps) {
  const typed = useSignal(String(slots.text ?? ''));
  const parts = useSignal<TypedPart[]>([]);
  const open = useSignal<number | null>(null);
  const copied = useSignal(false);
  /** The spelling this person picked before, by typed word. */
  const own = useSignal<Record<string, string>>(readKept(ctx.platform.settings.get(KEPT)));
  const latest = useRef(0);

  const change = async (text: string) => {
    typed.value = text;
    copied.value = false;
    const mine = ++latest.current;
    try {
      const { value } = await ctx.engines.run('translit', { text });
      // The answer for an older text must not cover a newer one.
      if (mine === latest.current) [parts.value, open.value] = [value, null];
    } catch {
      if (mine === latest.current) say('engine-failed');
    }
  };
  useEffect(() => void change(typed.value), []);

  const spelling = (part: Exclude<TypedPart, string>) => {
    const mine = own.value[part.typed.toLowerCase()];
    // "ma" depends on the sentence, so one choice must not settle it everywhere.
    return mine && !CONTEXT.has(part.typed.toLowerCase()) ? mine : part.choices[0]!;
  };
  /** Choices for words that depend on the sentence count for that place only. */
  const here = useSignal<Record<string, string>>({});
  const join = useSignal(ctx.platform.settings.get('typing.join') === 'yes');
  const spelled = parts.value.map((part, i) => (typeof part === 'string' ? part : here.value[`${i} ${part.typed}`] ?? spelling(part)));
  // "घर मा" becomes "घरमा", as books write it.
  const shown = spelled.map((word, i) => (join.value && word === ' ' && typeof parts.value[i - 1] === 'object' && ENDING.test(spelled[i + 1] ?? '') ? '' : word));
  const picking = open.value === null ? undefined : parts.value[open.value];

  const pick = (at: number, word: string) => {
    const roman = (parts.value[at] as Exclude<TypedPart, string>).typed;
    if (CONTEXT.has(roman.toLowerCase())) here.value = { ...here.value, [`${at} ${roman}`]: word };
    else {
      const others = Object.entries(own.value).filter(([typed]) => typed !== roman.toLowerCase());
      own.value = Object.fromEntries([...others, [roman.toLowerCase(), word] as const].slice(-MOST));
      ctx.platform.settings.set(KEPT, JSON.stringify(own.value));
    }
    open.value = null;
    copied.value = false;
  };
  const any = shown.some((s) => s.trim());

  return (
    <>
      <div class="fields">
        <label class="field wide typing">
          <span>{TEXT.typed[lang]}</span>
          <textarea
            rows={3} value={typed.value} placeholder={TEXT.hint[lang]} lang="ne-Latn" spellcheck={false} autocapitalize="off" autocomplete="off" {...{ autocorrect: 'off' }}
            onInput={(e) => void change(e.currentTarget.value)}
          />
        </label>
      </div>
      {any && (
        <>
          <h2>{TEXT.result[lang]}</h2>
          <p class="typed" lang="ne" role="group" aria-label={TEXT.result[lang]}>
            {parts.value.map((part, i) => (typeof part === 'string' ? shown[i]
              : <button key={i} type="button" aria-expanded={open.value === i} onClick={() => (open.value = open.value === i ? null : i)}>{shown[i]}</button>))}
          </p>
          {picking && typeof picking !== 'string' && (
            <div class="spellings" role="group" aria-label={`${TEXT.choose[lang]} ${picking.typed}`} lang="ne">
              {picking.choices.map((word) => <button key={word} type="button" aria-pressed={word === shown[open.value!]} onClick={() => pick(open.value!, word)}>{word}</button>)}
            </div>
          )}
          <p class="quiet">{TEXT.tap[lang]}</p>
          <label class="inline">
            <input type="checkbox" checked={join.value} onChange={(e) => { join.value = e.currentTarget.checked; copied.value = false; ctx.platform.settings.set('typing.join', join.value ? 'yes' : 'no'); }} />
            {TEXT.join[lang]}
          </label>
          <div class="actions">
            <button class="main" onClick={() => void ctx.platform.copy(shown.join('')).then(() => (copied.value = true), () => say('copy-failed'))}>
              {copied.value ? <DoneIcon /> : <CopyIcon />}{TEXT[copied.value ? 'copied' : 'copy'][lang]}
            </button>
            <button onClick={() => void change('')}><DeleteIcon />{TEXT.clear[lang]}</button>
          </div>
        </>
      )}
    </>
  );
}

const CONTEXT = new Set(['ma', 'pani']);
/** Endings that belong to the word before. */
const ENDING = /^(मा|को|का|की|ले|लाई|बाट|सँग|देखि|सम्म|हरू|हरूको|हरूका|हरूलाई|हरूले|हरूमा|हरूबाट|हरूसँग|द्वारा)$/;

function readKept(saved: string | undefined): Record<string, string> {
  try {
    return Object.fromEntries(Object.entries(JSON.parse(saved ?? '{}') as object).filter(([, word]) => typeof word === 'string'));
  } catch {
    return {};
  }
}
