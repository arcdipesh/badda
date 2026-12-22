import type { Capability, DeviceInfo, Platform } from '@badda/core';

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
    standalone: nav.standalone ?? matchMedia('(display-mode: standalone)').matches,
  };
}

/** Browser, installed web app and the Android launcher all use this one. */
export function createWebPlatform(): Platform {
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

  const probe = new File([''], 'a.jpg', { type: 'image/jpeg' });
  const canShare = typeof navigator.canShare === 'function' && navigator.canShare({ files: [probe] });

  return {
    device,
    capabilities() {
      const set = new Set<Capability>();
      if (navigator.mediaDevices) set.add('camera');
      if (canShare) set.add('share');
      if (navigator.onLine) set.add('online');
      return set;
    },
    files: {
      pick: ({ accept, multiple = false }) =>
        new Promise((resolve) => {
          const input = document.createElement('input');
          input.type = 'file';
          input.accept = accept;
          input.multiple = multiple;
          input.onchange = () => resolve([...(input.files ?? [])]);
          input.addEventListener('cancel', () => resolve([]));
          input.click();
        }),
      async save(file) {
        // Firefox shows a WebP in a new tab instead of saving it, unless its type is plain data.
        const data = file.type === 'image/webp' ? new Blob([file], { type: 'application/octet-stream' }) : file;
        const url = URL.createObjectURL(data);
        const link = document.createElement('a');
        link.href = url;
        link.download = file.name;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 60_000);
      },
    },
    copy: (text) => navigator.clipboard.writeText(text),
    share: canShare
      ? async (files) => {
          try {
            await navigator.share({ files });
          } catch (error) {
            // Closing the share sheet is not a failure.
            if ((error as Error).name !== 'AbortError') throw error;
          }
        }
      : undefined,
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
