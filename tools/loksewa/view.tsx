import { useSignal } from '@preact/signals';
import { useEffect, useRef } from 'preact/hooks';
import type { Lang, Localized, Platform, ToolViewProps } from '@badda/core';
import { DoneIcon, OpenPageIcon, StudyIcon } from '@badda/ui';
import { digits, type Question, type Topic } from './bank';
import { EXAMS, PLACES, STALE, age, coming, daysTo, type Coming, type Exam, type Paper } from './exams';
import { comma, paper, question, random, shuffle } from './make';
import { answerOf, readLoksewa, wantsEnd, wantsNext, type Asked } from './read';
import './loksewa.css';

const TEXT = {
  practise: { en: 'Practise', ne: 'अभ्यास' },
  ten: { en: '10 questions', ne: '१० प्रश्न' },
  full: { en: 'Whole paper: 50 questions, 45 minutes', ne: 'पूरा पत्र: ५० प्रश्न, ४५ मिनेट' },
  missed: { en: 'Ones you missed', ne: 'छुटेका प्रश्न' },
  exams: { en: 'What each exam asks', ne: 'कुन परीक्षामा के सोधिन्छ' },
  open: { en: 'Coming up', ne: 'आउँदै' },
  today: { en: 'today', ne: 'आज' },
  own: { en: 'Badda wrote these questions himself. They are not from the Commission, and not the ones you will meet. They do not cover English, Nepali grammar or current affairs. Check the facts before you rely on them.', ne: 'यी प्रश्न Badda आफैँले बनाएको हो। आयोगका होइनन्, परीक्षामा यही आउँछ भन्ने पनि होइन। अंग्रेजी, नेपाली व्याकरण र समसामयिक घटना यसमा छैनन्। भर पर्नुअघि तथ्य मिलाऊ।' },
  first: { en: 'First paper', ne: 'पहिलो पत्र' },
  main: { en: 'Main exam', ne: 'मुख्य परीक्षा' },
  last: { en: 'At the end', ne: 'अन्तिम चरण' },
  parts: { en: 'In the first paper', ne: 'पहिलो पत्रमा' },
  marks: { en: 'marks', ne: 'अङ्क' },
  pass: { en: 'pass', ne: 'उत्तीर्ण' },
  from: { en: 'From', ne: 'स्रोत' },
  checked: { en: 'compared on', ne: 'मिलाएको मिति' },
  notOfficial: { en: 'Badda could not read this on the Commission’s own page. Compare it with the official syllabus.', ne: 'यो आयोगकै पृष्ठबाट मिलाउन पाइएको छैन। आधिकारिक पाठ्यक्रमसँग मिलाऊ।' },
  old: { en: 'This was last compared a long time ago and may have changed.', ne: 'यो मिलाएको धेरै भयो, फेरिएको हुन सक्छ।' },
  news: { en: 'From the news of 23 Mangsir 2083. See the Commission’s notice before you go by it.', ne: '२०८३ मंसिर २३ को समाचारअनुसार। भर पर्नुअघि आयोगको सूचना हेर।' },
  next: { en: 'Next', ne: 'अर्को' },
  back: { en: 'Back', ne: 'अघिल्लो' },
  finish: { en: 'Finish', ne: 'सकाऊ' },
  result: { en: 'See the result', ne: 'नतिजा हेर' },
  right: { en: 'Right', ne: 'मिल्यो' },
  wrong: { en: 'Not quite', ne: 'मिलेन' },
  answer: { en: 'The answer', ne: 'सही उत्तर' },
  yours: { en: 'You chose', ne: 'तिम्रो उत्तर' },
  empty: { en: 'Left empty', ne: 'खाली' },
  needed: { en: 'Needed', ne: 'चाहिने' },
  left: { en: 'Time left', ne: 'बाँकी समय' },
  again: { en: '10 more', ne: 'अरू १०' },
  review: { en: 'The ones to look at again', ne: 'फेरि हेर्नुपर्ने' },
  all: { en: 'All of Lok Sewa', ne: 'लोक सेवाको सुरुमा' },
  hint: { en: 'You can also answer in the box: a, b, c or d.', ne: 'उत्तर बाकसमा पनि दिन सक्छौ: क, ख, ग वा घ।' },
} satisfies Record<string, Localized>;
export const TOPIC: Record<Topic, Localized> = {
  constitution: { en: 'Constitution', ne: 'संविधान' }, nepal: { en: 'Geography of Nepal', ne: 'नेपालको भूगोल' }, history: { en: 'History and literature', ne: 'इतिहास र साहित्य' }, world: { en: 'World', ne: 'विश्व' },
  office: { en: 'Office and management', ne: 'कार्यालय र व्यवस्थापन' }, science: { en: 'Science and computers', ne: 'विज्ञान र कम्प्युटर' }, maths: { en: 'Mathematics', ne: 'गणित' }, reasoning: { en: 'Reasoning', ne: 'बौद्धिक परीक्षण' },
};
const MONTHS: Localized[] = ['Baisakh वैशाख', 'Jestha जेठ', 'Asar असार', 'Shrawan साउन', 'Bhadra भदौ', 'Asoj असोज', 'Kattik कात्तिक', 'Mangsir मंसिर', 'Poush पुस', 'Magh माघ', 'Falgun फागुन', 'Chaitra चैत'].map((m) => { const [en, ne] = m.split(' ') as [string, string]; return { en, ne }; });
const MARK = 2, CUT = 0.4, PASS = 45, MINUTES = 45, LETTERS: Localized[] = ['a क', 'b ख', 'c ग', 'd घ'].map((m) => ({ en: m[0]!, ne: m[2]! }));
/** Up to sixty questions that were answered wrongly, the newest first. Only their names are kept. */
const kept = (platform: Platform) => (platform.settings.get('loksewa.missed') ?? '').split(' ').filter((id) => question(id));
const number = (n: number | string, lang: Lang) => (lang === 'ne' ? digits(String(n)) : String(n));

interface Run { questions: Question[]; /** Which option stands where, as they were mixed. */ order: number[][]; given: (number | null)[]; at: number; /** When a whole paper ends. */ until?: number; topic?: Topic; done: boolean }
export function View({ slots, hear, ctx, lang, say }: ToolViewProps) {
  const start = useRef<Asked>(readLoksewa(String(slots.ask ?? ''))).current, t = (text: Localized) => text[lang];
  const run = useSignal<Run | null>(null), exam = useSignal<string | undefined>(undefined), dates = useSignal(false), missed = useSignal(kept(ctx.platform)), top = useRef<HTMLDivElement>(null);

  function keep(id: string, wrong: boolean) {
    const rest = missed.value.filter((m) => m !== id);
    if (!wrong && rest.length === missed.value.length) return;
    missed.value = wrong ? [id, ...rest].slice(0, 60) : rest;
    ctx.platform.settings.set('loksewa.missed', missed.value.join(' '));
  }
  function begin(questions: Question[], more: Partial<Run> = {}) {
    if (!questions.length) return void say('loksewa-none-missed');
    const r = random(Math.floor(Math.random() * 2 ** 31));
    run.value = { questions, order: questions.map((q) => shuffle(r, q.options.map((_, i) => i))), given: questions.map(() => null), at: 0, done: false, ...more };
    say(more.until ? 'loksewa-paper' : 'loksewa-go', { number: number(questions.length, lang) });
    scrollTo(0, 0);
  }
  const mix = () => random(Math.floor(Math.random() * 2 ** 31));
  const practise = (topic?: Topic) => begin(paper(mix(), 10, topic && [topic]), topic ? { topic } : {});
  const whole = () => begin(paper(mix(), 50), { until: Date.now() + MINUTES * 60000 });
  const again = () => begin(missed.value.slice(0, 10).map((id) => question(id)!));
  function take(asked: Asked) {
    [exam.value, dates.value] = [asked.exam, !!asked.dates];
    if (asked.do === 'practice') practise(asked.topic);
    else if (asked.do === 'full') whole();
    else if (asked.do === 'missed') again();
    else if (asked.dates) {
      run.value = null;
      const next = coming(new Date()).find((c) => !asked.exam || c.exam === asked.exam);
      if (next) say('loksewa-date', { name: t(EXAMS.find((e) => e.id === next.exam)!.label), what: t(next.what), date: `${number(next.bs.day, lang)} ${t(MONTHS[next.bs.month - 1]!)}` }); else say('loksewa-no-date');
    } else { run.value = null; if (asked.exam) say('loksewa-exam', { name: t(EXAMS.find((e) => e.id === asked.exam)!.label) }); else say('loksewa-start'); }
  }

  function answer(place: number) {
    const now = run.value;
    if (!now || now.done) return;
    const q = now.questions[now.at]!, option = now.order[now.at]![place];
    if (option === undefined) return;
    // In practice the first answer stands. In a whole paper it can be changed, as on paper.
    if (!now.until && now.given[now.at] !== null) return;
    run.value = { ...now, given: now.given.map((g, i) => (i === now.at ? (g === option && now.until ? null : option) : g)) };
    if (now.until) return;
    keep(q.id, option !== 0);
    say(option === 0 ? 'loksewa-right' : 'loksewa-wrong', { name: t(q.options[0]!) });
  }
  function move(by: number) {
    const now = run.value;
    if (!now || now.done) return;
    if (now.at + by >= now.questions.length) return finish();
    run.value = { ...now, at: Math.max(0, now.at + by) };
    say('loksewa-next', { number: number(now.at + by + 1, lang) });
    top.current?.scrollIntoView({ block: 'start' });
  }
  function finish() {
    const now = run.value;
    if (!now || now.done) return;
    if (now.until) now.questions.forEach((q, i) => { if (now.given[i] !== null) keep(q.id, now.given[i] !== 0); });
    run.value = { ...now, done: true };
    const right = now.given.filter((g) => g === 0).length, marks = score(now);
    if (now.until) say(marks >= PASS ? 'loksewa-passed' : 'loksewa-not-passed', { marks: number(comma(marks), lang) });
    else say(right * 2 >= now.questions.length ? 'loksewa-well' : 'loksewa-keep-on', { right: number(right, lang), all: number(now.questions.length, lang) });
    scrollTo(0, 0);
  }

  const listen = (raw: string) => {
    const now = run.value;
    if (now && !now.done) {
      const place = answerOf(raw);
      if (place !== null) { answer(place); return true; }
      if (wantsNext(raw)) { move(1); return true; }
      if (wantsEnd(raw)) { finish(); return true; }
    } else if (now && wantsNext(raw)) { practise(now.topic); return true; }
    return false;
  };
  const latest = useRef(listen), ending = useRef(finish);
  latest.current = listen;
  ending.current = finish;
  useEffect(() => { hear?.((raw) => latest.current(raw)); take(start); return () => hear?.(null); }, []);

  if (run.value) return (
    <div ref={top} class="quiz">
      {run.value.done
        ? <Result run={run.value} lang={lang} t={t} />
        : <Ask key={run.value.at} run={run.value} lang={lang} t={t} answer={answer} timer={run.value.until ? <Left until={run.value.until} lang={lang} t={t} end={() => ending.current()} /> : null} />}
      <div class="actions">
        {run.value.done ? <>
          <button type="button" class="main" onClick={() => practise(run.value!.topic)}>{t(TEXT.again)}</button>
          {missed.value.length > 0 && <button type="button" onClick={again}>{t(TEXT.missed)} ({number(missed.value.length, lang)})</button>}
          <button type="button" onClick={() => take({ do: 'home' })}>{t(TEXT.all)}</button>
        </> : <>
          {run.value.until && run.value.at > 0 && <button type="button" onClick={() => move(-1)}>{t(TEXT.back)}</button>}
          {(run.value.until || run.value.given[run.value.at] !== null) && <button type="button" class="main" onClick={() => move(1)}>{t(run.value.at + 1 < run.value.questions.length ? TEXT.next : TEXT.result)}</button>}
          {run.value.at + 1 < run.value.questions.length && <button type="button" onClick={finish}>{t(TEXT.finish)}</button>}
        </>}
      </div>
      <p class="note">{t(run.value.done ? TEXT.own : TEXT.hint)}</p>
    </div>
  );
  const shown = EXAMS.find((e) => e.id === exam.value), soon = coming(new Date()).filter((c) => !shown || c.exam === shown.id);
  return (
    <>
      {dates.value && !soon.length && <Links t={t} />}
      {dates.value && soon.length > 0 && <Soon list={soon} lang={lang} t={t} />}
      {shown && <Card e={shown} lang={lang} t={t} />}
      {!dates.value && soon.length > 0 && <Soon list={soon} lang={lang} t={t} />}
      <h2>{t(TEXT.practise)}</h2>
      <div class="actions">
        <button type="button" class="main" onClick={() => practise()}><StudyIcon />{t(TEXT.ten)}</button>
        <button type="button" onClick={whole}>{t(TEXT.full)}</button>
        {missed.value.length > 0 && <button type="button" onClick={again}>{t(TEXT.missed)} ({number(missed.value.length, lang)})</button>}
      </div>
      <div class="chips">{(Object.keys(TOPIC) as Topic[]).map((topic) => <button key={topic} type="button" onClick={() => practise(topic)}>{t(TOPIC[topic])}</button>)}</div>
      <h2>{t(TEXT.exams)}</h2>
      <div class="chips">{EXAMS.filter((e) => e !== shown).map((e) => <button key={e.id} type="button" onClick={() => { take({ do: 'exam', exam: e.id }); scrollTo(0, 0); }}>{t(e.label)}</button>)}</div>
      {!(dates.value && !soon.length) && <Links t={t} />}
      <p class="note">{t(TEXT.own)}</p>
    </>
  );
}

interface Shared { lang: Lang; t: (text: Localized) => string }
/** Two marks for a right answer, a fifth of that taken away for a wrong one. */
export const score = ({ given }: Pick<Run, 'given'>) => Math.round(given.reduce<number>((sum, g) => sum + (g === null ? 0 : g === 0 ? MARK : -CUT), 0) * 10) / 10;

function Ask({ run, lang, t, answer, timer }: Shared & { run: Run; answer: (place: number) => void; timer: preact.JSX.Element | null }) {
  const q = run.questions[run.at]!, given = run.given[run.at]!, told = !run.until && given !== null;
  return (
    <section class="question" aria-label={`${number(run.at + 1, lang)} / ${number(run.questions.length, lang)}`}>
      <p class="where"><span>{number(run.at + 1, lang)} / {number(run.questions.length, lang)}</span><span>{t(TOPIC[q.topic])}</span>{timer}</p>
      <progress value={run.at + (given !== null ? 1 : 0)} max={run.questions.length} aria-hidden="true" />
      <h2>{t(q.ask)}</h2>
      <div class="options">{run.order[run.at]!.map((option, place) => (
        <button key={option} type="button" disabled={told} aria-pressed={given === option} class={told && option === 0 ? 'right' : told && option === given ? 'wrong' : undefined} onClick={() => answer(place)}>
          <b>{t(LETTERS[place]!)}</b><span>{t(q.options[option]!)}</span>{told && option === 0 && <DoneIcon size={22} aria-hidden="true" />}
        </button>
      ))}</div>
      {told && <div class="why" role="status"><b>{t(given === 0 ? TEXT.right : TEXT.wrong)}</b><p>{t(q.why)}</p>{q.source && <small>{t(q.source)}</small>}</div>}
    </section>
  );
}
/** One wait at a time, up to the next whole second. The end is a moment, so sleeping phones do not gain time. */
function Left({ until, lang, t, end }: Shared & { until: number; end: () => void }) {
  const left = useSignal(Math.max(0, until - Date.now()));
  useEffect(() => {
    let timer = 0;
    const tick = () => {
      clearTimeout(timer);
      left.value = Math.max(0, until - Date.now());
      if (!left.value) return end();
      if (!document.hidden) timer = window.setTimeout(tick, (left.value % 1000) + 5);
    };
    tick();
    document.addEventListener('visibilitychange', tick);
    return () => { clearTimeout(timer); document.removeEventListener('visibilitychange', tick); };
  }, []);
  const s = Math.ceil(left.value / 1000);
  return <time class="left" aria-label={t(TEXT.left)}>{number(`${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`, lang)}</time>;
}
function Result({ run, lang, t }: Shared & { run: Run }) {
  const right = run.given.filter((g) => g === 0).length, empty = run.given.filter((g) => g === null).length, wrong = run.given.length - right - empty, look = run.questions.map((q, i) => ({ q, given: run.given[i]! })).filter((x) => x.given !== 0 && (run.until || x.given !== null));
  return (
    <section class="question">
      <h2>{run.until ? `${number(comma(score(run)), lang)} / ${number(run.questions.length * MARK, lang)}` : `${number(right, lang)} / ${number(run.questions.length, lang)}`}</h2>
      <dl class="tally"><div><dt>{t(TEXT.right)}</dt><dd>{number(right, lang)}</dd></div><div><dt>{t(TEXT.wrong)}</dt><dd>{number(wrong, lang)}</dd></div><div><dt>{t(TEXT.empty)}</dt><dd>{number(empty, lang)}</dd></div>{run.until && <div><dt>{t(TEXT.needed)}</dt><dd>{number(PASS, lang)}</dd></div>}</dl>
      {look.length > 0 && <><h3>{t(TEXT.review)}</h3><ol>{look.map(({ q, given }) => <li key={q.id}><p>{t(q.ask)}</p><p><b>{t(TEXT.answer)}:</b> {t(q.options[0]!)}{given !== null && <span class="quiet"> · {t(TEXT.yours)}: {t(q.options[given]!)}</span>}</p><p class="quiet">{t(q.why)}</p></li>)}</ol></>}
    </section>
  );
}
function Papers({ title, list, lang, t }: Shared & { title: Localized; list: Paper[] }) {
  return <><h3>{t(title)}</h3><ul>{list.map((x) => <li key={x.name.en}><b>{t(x.name)}</b><span class="quiet">{number(x.marks, lang)} {t(TEXT.marks)}{x.pass ? `, ${t(TEXT.pass)} ${number(x.pass, lang)}` : ''}{lang === 'ne' ? '। ' : '. '}{t(x.how)}</span></li>)}</ul></>;
}
function Card({ e, lang, t }: Shared & { e: Exam }) {
  const official = e.source.some((s) => s.official);
  return (
    <article class="lok exam" aria-label={t(e.label)}>
      <h2>{t(e.label)}</h2>
      {age(e, new Date()) > STALE && <p class="careful">{t(TEXT.old)}</p>}
      {e.also && <p>{t(e.also)}</p>}
      <Papers title={TEXT.first} list={e.first} lang={lang} t={t} />
      <h3>{t(TEXT.parts)}</h3><ul class="plain">{e.parts.map((x) => <li key={x.en}>{t(x)}</li>)}</ul>
      {e.main && <Papers title={TEXT.main} list={e.main} lang={lang} t={t} />}
      {e.last && <Papers title={TEXT.last} list={e.last} lang={lang} t={t} />}
      {e.notes.map((n) => <p key={n.en}>{t(n)}</p>)}
      <p class="from">{t(TEXT.from)}: {e.source.map((s, i) => <>{i > 0 && ', '}<a key={s.url} href={s.url} target="_blank" rel="noopener noreferrer">{t(s.name)}</a></>)}, {t(TEXT.checked)} {e.checked}.{!official && ` ${t(TEXT.notOfficial)}`}</p>
    </article>
  );
}
function Soon({ list, lang, t }: Shared & { list: Coming[] }) {
  const now = new Date(), days = (n: number) => (n === 0 ? t(TEXT.today) : lang === 'ne' ? `${digits(String(n))} दिन बाँकी` : `in ${n} ${n === 1 ? 'day' : 'days'}`);
  return (
    <section class="lok soon">
      <h2>{t(TEXT.open)}: {t(EXAMS.find((e) => e.id === list[0]!.exam)!.label)}</h2>
      <dl>{list.map((c) => <div key={c.what.en}><dt>{t(c.what)}</dt><dd>{number(c.bs.day, lang)} {t(MONTHS[c.bs.month - 1]!)} <span class="quiet">{days(daysTo(c.bs, now))}</span></dd></div>)}</dl>
      <p class="from">{t(TEXT.from)}: <a href={list[0]!.source.url} target="_blank" rel="noopener noreferrer">{list[0]!.source.name}</a>. {t(TEXT.news)}</p>
    </section>
  );
}
const Links = ({ t }: { t: (text: Localized) => string }) => <div class="lok go">{PLACES.map((l) => <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer"><b>{t(l.label)}</b><small>{new URL(l.url).hostname}</small><OpenPageIcon size={20} aria-hidden="true" /></a>)}</div>;
