import { handle, type Model, type Store } from '../packages/server/src/api';

/** The parts of Cloudflare Workers KV that are used here. */
interface Namespace {
  getWithMetadata(key: string, type: 'arrayBuffer'): Promise<{ value: ArrayBuffer | null; metadata: unknown }>;
  put(key: string, value: ArrayBuffer | string, options: { expirationTtl: number; metadata: unknown }): Promise<void>;
  delete(key: string): Promise<void>;
}

const store = (kv: Namespace): Store => ({
  async get(key) {
    const { value, metadata } = await kv.getWithMetadata(key, 'arrayBuffer');
    return value && { value, note: metadata };
  },
  put: (key, value, { seconds, note }) => kv.put(key, value, { expirationTtl: seconds, metadata: note }),
  delete: (key) => kv.delete(key),
});

/** The part of Cloudflare Workers AI that is used here. */
interface Models { run(model: string, input: unknown): Promise<unknown> }
/** Knows many languages and is cheap. Any chat model from the Workers AI list can stand here. */
const MODEL = '@cf/google/gemma-4-26b-a4b-it';
const model = (ai: Models): Model => (messages) => ai.run(MODEL, { messages, max_completion_tokens: 12, temperature: 0, chat_template_kwargs: { enable_thinking: false } });

/** Counts requests from one address. Set in wrangler.jsonc. */
interface Limit { limit(options: { key: string }): Promise<{ success: boolean }> }
interface Env { ASSETS: { fetch(request: Request): Promise<Response> }; BADDA?: Namespace; AI?: Models; LIMIT?: Limit }

/** The whole site on Cloudflare Workers: files as they are, and the small server under /api/. */
export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (!new URL(request.url).pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
    // One person cannot use up the day for everyone.
    const slow = env.LIMIT && !(await env.LIMIT.limit({ key: request.headers.get('CF-Connecting-IP') ?? 'unknown' })).success;
    if (slow) return new Response('{"problem":"busy"}', { status: 503, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Retry-After': '60' } });
    return handle(request, env.BADDA && store(env.BADDA), Date.now(), env.AI && model(env.AI));
  },
};
