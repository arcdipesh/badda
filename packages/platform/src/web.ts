import type { Capability, DeviceInfo, Platform } from '@badda/core';
import { watchOpened } from './opened';
import { createShelf } from './shelf';
import { createListen } from './speech';

interface InstallEvent extends Event {
  prompt(): Promise<unknown>;
}

function readDevice(): DeviceInfo {
  const nav = navigator as Navigator & {
    deviceMemory?: number; connection?: { saveData?: boolean }; standalone?: boolean;
  };
  const ua = nav.userAgent;
  // iPadOS reports itself as a Mac, but no Mac has a touch screen.
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && nav.maxTouchPoints > 1);
  return {
    kind: ios ? 'ios' : /Android/.test(ua) ? 'android' : 'desktop',
    memoryGB: nav.deviceMemory,
    gpu: 'gpu' in nav,
    saveData: nav.connection?.saveData ?? false,
    language: nav.language || 'en',
    standalone: nav.standalone ?? matchMedia('(display-mode: standalone)').matches,
  };
}

/** Browser, installed web app and the Android launcher all use this one. */
export function createWebPlatform({ server = false, helper = false }: { server?: boolean; helper?: boolean } = {}): Platform {
  const device = readDevice();
  const memory = new Map<string, string>();
  const listeners = new Set<() => void>();
  let installEvent: InstallEvent | null = null;
  const changeInstall = (event: InstallEvent | null) => {
    installEvent = event;
    listeners.forEach((l) => l());
  };
  addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    changeInstall(e as InstallEvent);
  });
  addEventListener('appinstalled', () => changeInstall(null));

  const night = matchMedia('(prefers-color-scheme: dark)');
  const probe = new File([''], 'a.jpg', { type: 'image/jpeg' });
  const canShare = typeof navigator.canShare === 'function' && navigator.canShare({ files: [probe] });

  /** Closing the share sheet is not a failure. */
  const sharing = async (what: ShareData) => {
    try {
      await navigator.share(what);
    } catch (error) {
      if ((error as Error).name !== 'AbortError') throw error;
    }
  };

  return {
    device,
    capabilities() {
      const set = new Set<Capability>();
      if (navigator.mediaDevices) set.add('camera');
      if (canShare) set.add('share');
      if (navigator.onLine) set.add('online');
      if (server) set.add('server');
      return set;
    },
    files: {
      pick: ({ accept, multiple = false, camera = false }) =>
        new Promise((resolve) => {
          const input = document.createElement('input');
          input.type = 'file';
          input.accept = accept;
          input.multiple = multiple;
          if (camera) input.setAttribute('capture', 'environment');
          input.onchange = () => resolve([...(input.files ?? [])]);
          input.addEventListener('cancel', () => resolve([]));
          input.click();
        }),
      async save(file) {
        const url = URL.createObjectURL(file);
        const link = document.createElement('a');
        link.href = url;
        link.download = file.name;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 60_000);
      },
    },
    server: server ? { origin: location.origin, helper, send: (path, init) => fetch(`/api${path}`, init) } : undefined,
    onOpened: watchOpened,
    copy: (text) => navigator.clipboard.writeText(text),
    share: canShare ? (files) => sharing({ files }) : undefined,
    shareText: typeof navigator.share === 'function' ? (text) => sharing(/^https?:\S+$/.test(text) ? { url: text } : { text }) : undefined,
    listen: createListen(),
    dark: { now: () => night.matches, onChange: (listener) => night.addEventListener('change', listener) },
    settings: {
      get(key) {
        try {
          return localStorage.getItem(`badda.${key}`) ?? memory.get(key);
        } catch {
          return memory.get(key);
        }
      },
      set(key, value) {
        memory.set(key, value);
        try {
          localStorage.setItem(`badda.${key}`, value);
        } catch {
          // Private browsing: keep it for this visit only.
        }
      },
    },
    shelf: createShelf(),
    install: {
      prompt: () => {
        const event = installEvent;
        return event && (async () => {
          await event.prompt();
          changeInstall(null);
        });
      },
      onChange(listener) {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
    },
  };
}
