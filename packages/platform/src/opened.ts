/** Where open-with.js leaves files that Android's share sheet sent. */
const SHELF = 'opened-files';

interface Launch { files?: { getFile(): Promise<File> }[] }

/** Takes the files off the shelf, so a reload does not open them twice. */
async function takeShared(): Promise<File[]> {
  if (!('caches' in globalThis) || !(await caches.has(SHELF))) return [];
  const shelf = await caches.open(SHELF);
  const files = await Promise.all((await shelf.keys()).map(async (key) => {
    const kept = (await shelf.match(key))!;
    const name = decodeURIComponent(kept.headers.get('X-Name') ?? 'file');
    return new File([await kept.blob()], name, { type: kept.headers.get('Content-Type') ?? '' });
  }));
  await caches.delete(SHELF);
  return files;
}

export function watchOpened(listener: (files: File[]) => void) {
  const tell = (files: File[]) => files.length && listener(files);
  void takeShared().then(tell, () => {});
  // The iPhone app copies the files in and says where it serves them.
  addEventListener('badda-opened', (event) => {
    const list = (event as CustomEvent<{ url: string; name: string; type: string }[]>).detail;
    void Promise.all(list.map(async ({ url, name, type }) => new File([await (await fetch(url)).blob()], name, { type }))).then(tell, () => {});
  });
  // "Open with" on a computer, for the installed app in Chrome and Edge.
  const queue = (globalThis as { launchQueue?: { setConsumer(take: (launch: Launch) => void): void } }).launchQueue;
  queue?.setConsumer(({ files }) => void Promise.all((files ?? []).map((f) => f.getFile())).then(tell, () => {}));
}
