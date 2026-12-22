# 0001: Foundations

**Changed:** Repository, checks, app shell, the four contracts, engine host, tool registry, web platform layer, command box, and two pilot tools (land units, photo compress).

**Left to do:** See F1, F3 and F4 in [STATUS.md](../STATUS.md).

**How to test it:** Run `pnpm check` and `pnpm e2e`. By hand: type "oi badda 8 aana lai ropani", then change the photo engine in Settings and compress the same photo again.

**Watch out for:**

- The browser tests run with the live security policy. A library that needs `eval` will fail there.
- `intent` scores a phrase by how much of it the tool examples explain. Adding a tool can change close calls, so check `tests/routing.test.ts`.
- `optimizeDeps.exclude` in `apps/web/vite.config.ts` is needed for libraries that load a `.wasm` file next to their code.
