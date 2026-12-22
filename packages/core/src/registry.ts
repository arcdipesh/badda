import type { Capability, ToolManifest } from './contracts';

/** Holds every tool. Throws early on mistakes a contributor can fix. */
export class ToolRegistry {
  private readonly tools = new Map<string, ToolManifest>();

  /** `modules` maps a folder name to its manifest. */
  constructor(modules: Record<string, ToolManifest>) {
    for (const [folder, manifest] of Object.entries(modules)) {
      if (manifest.id !== folder) throw new Error(`tools/${folder}: id is "${manifest.id}", expected "${folder}"`);
      if (manifest.examples.length < 3) throw new Error(`tools/${folder}: needs at least 3 example phrases`);
      this.tools.set(folder, manifest);
    }
  }

  get(id: string): ToolManifest | undefined {
    return this.tools.get(id);
  }

  available(capabilities: Set<Capability>): ToolManifest[] {
    return [...this.tools.values()]
      .filter((t) => (t.needs ?? []).every((c) => capabilities.has(c)))
      .sort((a, b) => a.phase - b.phase || a.id.localeCompare(b.id));
  }
}
