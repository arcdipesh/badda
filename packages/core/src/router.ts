import type { CleanQuery, EngineRunner, FileKind, ToolManifest } from './contracts';
import type { Cleaner } from './text/clean';

export type Route =
  | { kind: 'open'; tool: ToolManifest; query: CleanQuery }
  | { kind: 'choose'; tools: ToolManifest[]; query: CleanQuery }
  | { kind: 'none'; query: CleanQuery };

const MEANS: Record<FileKind, string> = { photo: 'photo', pdf: 'pdf', table: 'statistics', text: 'text', office: 'file' };
/** "Make this smaller" says nothing about what "this" is. The file in the box does. */
export const aboutFile = (raw: string, kind: FileKind) => `${MEANS[kind]} ${raw}`;

/** Sure enough to open a tool without asking. */
const OPEN_AT = 0.6;
/** Below this the match is noise. */
const SHOW_AT = 0.2;
/** The winner must beat the runner-up by this much. */
const LEAD = 0.15;
export const WITH_FILE = { sure: 0.42, lead: 0.05 };

/** `sure` is lower when only a few tools can fit, as with a file in the box: a wrong guess then costs one more sentence. */
export function createRouter(engines: EngineRunner, clean: Cleaner, tools: ToolManifest[], { sure = OPEN_AT, lead = LEAD } = {}) {
  const trained = tools.map((t) => ({ id: t.id, examples: t.examples.map((e) => clean(e).tokens) }));
  const byId = new Map(tools.map((t) => [t.id, t]));

  return async (raw: string): Promise<Route> => {
    const query = clean(raw);
    const claims = tools.map((tool) => ({ tool, score: tool.claims?.(query) ?? 0 })).sort((a, b) => b.score - a.score);
    if (claims[0] && claims[0].score >= OPEN_AT) return { kind: 'open', tool: claims[0].tool, query };
    const { value } = await engines.run('intent', { tokens: query.tokens, tools: trained.filter((t) => !claims.some((c) => c.tool.id === t.id && c.score < 0)) });
    const matches = value.filter((m) => m.score >= SHOW_AT).slice(0, 3);
    const [first, second] = matches;
    if (!first) return { kind: 'none', query };
    if (first.score >= sure && first.score - (second?.score ?? 0) >= lead) {
      return { kind: 'open', tool: byId.get(first.toolId)!, query };
    }
    return { kind: 'choose', tools: matches.map((m) => byId.get(m.toolId)!), query };
  };
}

/** With a file in the box, "1200 ma 13% jod" is still a sum. True when a tool that cannot open the file is certain from the shape of the words alone. */
export function plainlyOther(query: CleanQuery, tools: ToolManifest[], fit: ToolManifest[]): boolean {
  const best = (list: ToolManifest[]) => Math.max(0, ...list.map((t) => t.claims?.(query) ?? 0));
  const other = best(tools.filter((t) => !fit.includes(t)));
  return other >= 0.9 && other > best(fit);
}
