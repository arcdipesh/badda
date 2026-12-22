# 0020: Your other devices, and the home page strip

**Changed:** Settings has "Your other devices" where the site has a server. The home page shows today's Nepali date and a clock. Badda never uses the ta form any more; a test keeps it that way.

**Left to do:** A QR code for the link. Try it on two real phones once the site is live.

**How to test it:** `pnpm vitest run tests/sync.test.ts`, and `pnpm exec playwright test e2e/sync.spec.ts` with two browsers.

**Watch out for:** A new list needs a line in `SYNCED` in `packages/core/src/sync.ts`. Start its setting name with the tool's id and a dot: that is how syncing knows the list is open on screen.
