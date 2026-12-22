import { useSignal } from '@preact/signals';
import { useEffect } from 'preact/hooks';
import { fingerprint, openSealed, sealFile, secretWord, type Localized, type ToolViewProps } from '@badda/core';
import { AddFileIcon, CopyIcon, DeleteIcon, DoneIcon, DownloadIcon, LockIcon, ShareIcon } from '@badda/ui';
import { ACCEPT, DAYS, MOST_BYTES, address, keepLinks, kindOf, myLinks, readLink, safeName, type Link } from './links';

const TEXT = {
  how: {
    en: 'Badda locks the file on this device, then stores the locked copy until the link runs out. The key is inside the link, so anyone you give the link to can open the file, and Badda cannot.',
    ne: 'Badda ले फाइल यही डिभाइसमा लक गर्छ, अनि लिङ्क सकिएसम्म लक गरिएको प्रति राख्छ। साँचो लिङ्कभित्रै हुन्छ, त्यसैले लिङ्क पाउनेले फाइल खोल्न सक्छ, Badda ले सक्दैन।',
  },
  allowed: { en: 'Photos, PDF, text, Word, Excel and PowerPoint files up to 10 MB.', ne: '१० MB सम्मका फोटो, PDF, टेक्स्ट, Word, Excel र PowerPoint फाइल।' },
  lasts: { en: 'The link works for', ne: 'लिङ्क चल्ने समय' },
  days: { en: ['1 day', '3 days', '7 days'], ne: ['१ दिन', '३ दिन', '७ दिन'] },
  choose: { en: 'Choose a file and make a link', ne: 'फाइल छानेर लिङ्क बनाऊ' },
  another: { en: 'Share another file', ne: 'अर्को फाइल पठाऊ' },
  copy: { en: 'Copy link', ne: 'लिङ्क कपी गर' },
  copied: { en: 'Copied', ne: 'कपी भयो' },
  send: { en: 'Send link', ne: 'लिङ्क पठाऊ' },
  mine: { en: 'Links from this device', ne: 'यो डिभाइसबाट बनेका लिङ्क' },
  until: { en: 'Works until', ne: 'चल्ने मिति' },
  stop: { en: 'Stop sharing', ne: 'सेयर बन्द गर' },
  save: { en: 'Save file', ne: 'फाइल सेभ गर' },
  careful: { en: 'Open it only if you know who sent it.', ne: 'पठाउने मान्छे चिनेको भए मात्र खोल।' },
  own: { en: 'Share a file of your own', ne: 'आफ्नो फाइल पठाऊ' },
} satisfies Record<string, Localized | Record<'en' | 'ne', string[]>>;

const size = (bytes: number) => (bytes < 1e6 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`);

export function View(props: ToolViewProps) {
  return props.slots.link ? <Received {...props} /> : <Send {...props} />;
}

function Send({ opened, ctx: { platform }, lang, say }: ToolViewProps) {
  const days = useSignal<number>(1);
  const busy = useSignal(false);
  const made = useSignal<Link | null>(null);
  const links = useSignal(myLinks(platform, Date.now()));
  const copied = useSignal('');
  const server = platform.server;
  useEffect(() => { if (!server) say('share-off'); }, []);
  if (!server) return null;

  const change = (list: Link[]) => {
    links.value = list;
    keepLinks(platform, list);
  };
  const date = (until: number) => new Intl.DateTimeFormat(lang === 'ne' ? 'ne-NP' : 'en-GB', { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' }).format(until);

  async function choose() {
    const [file] = await platform.files.pick({ accept: ACCEPT });
    if (file) await take(file);
  }
  useEffect(() => { if (opened?.[0]) void take(opened[0]); }, []);

  async function take(file: File) {
    const name = safeName(file.name);
    if (!kindOf(name)) return say('share-kind');
    if (file.size > MOST_BYTES) return say('share-big');
    [busy.value, made.value, copied.value] = [true, null, ''];
    say('share-working');
    try {
      const { sealed, key } = await sealFile(name, new Uint8Array(await file.arrayBuffer()));
      const owner = secretWord();
      const answer = await server!.send(`/share?days=${days.value}`, { method: 'POST', body: sealed as BodyInit, headers: { 'Content-Type': 'application/octet-stream', 'X-Badda-Owner': await fingerprint(owner) } });
      if (!answer.ok) return say(answer.status === 413 ? 'share-big' : 'share-busy');
      const { id, until } = await answer.json() as { id: string; until: number };
      made.value = { id, key, owner, name, until };
      change([made.value, ...links.value]);
      say('share-done');
    } catch {
      say(platform.capabilities().has('online') ? 'share-busy' : 'share-offline');
    } finally {
      busy.value = false;
    }
  }
  const copy = (link: Link) => platform.copy(address(server.origin, link)).then(() => (copied.value = link.id), () => say('copy-failed'));
  async function stop(link: Link) {
    try {
      const answer = await server!.send(`/share/${link.id}`, { method: 'DELETE', headers: { 'X-Badda-Owner': link.owner } });
      if (!answer.ok) return say('share-busy');
      change(links.value.filter((l) => l.id !== link.id));
      if (made.value?.id === link.id) made.value = null;
      say('share-stopped');
    } catch {
      say('share-offline');
    }
  }
  const CopyButton = ({ link, main }: { link: Link; main?: boolean }) => (
    <button class={main ? 'main' : 'plain'} onClick={() => void copy(link)}>{copied.value === link.id ? <DoneIcon /> : <CopyIcon />}{TEXT[copied.value === link.id ? 'copied' : 'copy'][lang]}</button>
  );

  return (
    <>
      {made.value && (
        <>
          <p class="found">{address(server.origin, made.value)}</p>
          <p class="quiet">{made.value.name}. {TEXT.until[lang]} {date(made.value.until)}.</p>
          <div class="actions">
            <CopyButton link={made.value} main />
            {platform.shareText && <button onClick={() => void platform.shareText!(address(server.origin, made.value!)).catch(() => say('copy-failed'))}><ShareIcon />{TEXT.send[lang]}</button>}
          </div>
        </>
      )}
      <div class="fields">
        <label class="field">
          <span>{TEXT.lasts[lang]}</span>
          <select value={days.value} disabled={busy.value} onChange={(e) => (days.value = Number(e.currentTarget.value))}>
            {DAYS.map((n, i) => <option key={n} value={n}>{TEXT.days[lang][i]}</option>)}
          </select>
        </label>
      </div>
      {busy.value && <progress />}
      <div class="actions"><button class={made.value ? '' : 'main'} disabled={busy.value} onClick={() => void choose()}><AddFileIcon />{TEXT[made.value ? 'another' : 'choose'][lang]}</button></div>
      <p class="quiet">{TEXT.allowed[lang]}</p>
      <p><LockIcon size={18} /> {TEXT.how[lang]}</p>
      {links.value.length > 0 && (
        <>
          <h2>{TEXT.mine[lang]}</h2>
          <ul class="papers">
            {links.value.map((link) => (
              <li key={link.id} class="paper">
                <h3>{link.name}</h3>
                <p class="quiet">{TEXT.until[lang]} {date(link.until)}</p>
                <div class="row"><CopyButton link={link} /><button class="stop" onClick={() => void stop(link)}><DeleteIcon />{TEXT.stop[lang]}</button></div>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

function Received({ slots, ctx: { platform }, lang, say }: ToolViewProps) {
  const file = useSignal<File | null>(null);
  const picture = useSignal('');
  const waiting = useSignal(true);
  useEffect(() => {
    let left = false, url = '';
    void (async () => {
      const link = readLink(String(slots.link));
      if (!platform.server) return say('share-off');
      if (!link) return say('share-gone');
      say('share-opening');
      try {
        const answer = await platform.server.send(`/share/${link.id}`);
        if (left) return;
        if (!answer.ok) return say(answer.status === 404 ? 'share-gone' : 'share-busy');
        const opened = await openSealed(new Uint8Array(await answer.arrayBuffer()), link.key).catch(() => null);
        if (left) return;
        if (!opened) return say('share-wrong');
        const name = safeName(opened.name), type = kindOf(name);
        if (!type) return say('share-wrong');
        file.value = new File([opened.file], name, { type });
        if (/^image\/(jpeg|png|webp)$/.test(type)) picture.value = url = URL.createObjectURL(file.value);
        say('share-received');
      } catch {
        if (!left) say(platform.capabilities().has('online') ? 'share-busy' : 'share-offline');
      } finally {
        waiting.value = false;
      }
    })().finally(() => (waiting.value = false));
    return () => {
      left = true;
      URL.revokeObjectURL(url);
    };
  }, []);
  return (
    <>
      {waiting.value && <progress />}
      {file.value && (
        <>
          <p class="found">{file.value.name} <small>{size(file.value.size)}</small></p>
          <p>{TEXT.careful[lang]}</p>
          {picture.value && <div class="photo"><img src={picture.value} alt={file.value.name} /></div>}
          <div class="actions"><button class="main" onClick={() => void platform.files.save(file.value!)}><DownloadIcon />{TEXT.save[lang]}</button></div>
        </>
      )}
      <p><a href="#/t/share">{TEXT.own[lang]}</a></p>
    </>
  );
}
