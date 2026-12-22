# 0012: Share links and feedback

**Changed:** `packages/server` (one file, imports nothing), `functions/api` for Cloudflare, tool `share`, page `#/feedback`, `privacy.html`. The platform contract gained `server` and `shareText`. A tool can now be opened with something after its name: `#/t/share/abc` arrives as `slots.link`.

**Left to do:** Switch it on (DEPLOY.md, step 5) and try one link between two phones.

**How to test it:** `pnpm vitest run tests/server.test.ts`, `pnpm e2e e2e/server.spec.ts`, and the same browser test on Cloudflare's runtime as described in DEPLOY.md. It passed there on 22 Dec 2026.

**Watch out for:**

- Never put the key in a request, a log or an error message. A browser test checks that it is not sent.
- `kindOf` decides the type from the name. Do not trust a type that arrives with a file.
- Anything new that leaves the device needs a line on the screen, a line in `privacy.html` and a decision record.
