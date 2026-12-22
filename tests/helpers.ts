import { readdirSync } from 'node:fs';
import type { DeviceInfo, ToolManifest } from '@badda/core';

export const phone: DeviceInfo = { kind: 'android', memoryGB: 4, gpu: false, saveData: false, standalone: false, language: 'en' };

/** Loads every tools/<folder>/manifest.ts, the same way the app does. */
export async function loadManifests(): Promise<Record<string, ToolManifest>> {
  const folders = readdirSync('tools', { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
  return Object.fromEntries(await Promise.all(folders.map(async (name) =>
    [name, (await import(`../tools/${name}/manifest.ts`)).manifest] as const)));
}
