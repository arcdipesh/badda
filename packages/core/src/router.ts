import type { CleanQuery, EngineRunner, ToolManifest } from './contracts';
import type { Cleaner } from './text/clean';

export type Route =
  | { kind: 'open'; tool: ToolManifest; query: CleanQuery }
  | { kind: 'choose'; tools: ToolManifest[]; query: CleanQuery }
  | { kind: 'none'; query: CleanQuery };

/** Sure enough to open a tool without asking. */
const OPEN_AT = 0.6;
/** Below this the match is noise. */
const SHOW_AT = 0.2;
/** The winner must beat the runner-up by this much. */
const LEAD = 0.15;

export function createRouter(engines: EngineRunner, clean: Cleaner, tools: ToolManifest[]) {
  const trained = tools.map((t) => ({ id: t.id, examples: t.examples.map((e) => clean(e).tokens) }));
  const byId = new Map(tools.map((t) => [t.id, t]));

  return async (raw: string): Promise<Route> => {
    const query = clean(raw);
    const claims = tools.map((tool) => ({ tool, score: tool.claims?.(query) ?? 0 })).sort((a, b) => b.score - a.score);
    if (claims[0] && claims[0].score >= OPEN_AT) return { kind: 'open', tool: claims[0].tool, query };
    const { value } = await engines.run('intent', { tokens: query.tokens, tools: trained });
    const matches = value.filter((m) => m.score >= SHOW_AT).slice(0, 3);
    const [first, second] = matches;
    if (!first) return { kind: 'none', query };
    if (first.score >= OPEN_AT && first.score - (second?.score ?? 0) >= LEAD) {
      return { kind: 'open', tool: byId.get(first.toolId)!, query };
    }
    return { kind: 'choose', tools: matches.map((m) => byId.get(m.toolId)!), query };
  };
}
