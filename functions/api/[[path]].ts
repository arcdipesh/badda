import { handle, type Model, type Store } from '../../packages/server/src/api';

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

/** Answers everything under /api/. `BADDA` is the KV namespace and `AI` the Workers AI binding, both set in the Cloudflare dashboard. */
export const onRequest = ({ request, env }: { request: Request; env: { BADDA?: Namespace; AI?: Models } }) => handle(request, env.BADDA && store(env.BADDA), Date.now(), env.AI && model(env.AI));
