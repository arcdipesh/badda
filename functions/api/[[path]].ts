import { handle, type Store } from '../../packages/server/src/api';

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

/** Answers everything under /api/. `BADDA` is the KV namespace bound in the Cloudflare dashboard. */
export const onRequest = ({ request, env }: { request: Request; env: { BADDA?: Namespace } }) => handle(request, env.BADDA && store(env.BADDA));
