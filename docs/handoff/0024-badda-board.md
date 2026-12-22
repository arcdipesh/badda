# 0024: Badda Board

**Changed:** New tool `tools/board`, `hear` and `shelf` in the contracts, `plainlyOther` in the router. See [decision 0024](../decisions/0024-badda-board.md).

**Left to do:** 3D. Boards on other devices (they are not part of syncing yet). Freehand drawing. PDF pages on a board. Dates and durations on steps, for a real schedule. Community extensions.

**How to test it:** `pnpm vitest run tests/board.test.ts` and `pnpm exec playwright test e2e/board.spec.ts`.

**Watch out for:** `read()` hears every sentence while a board is open. When you add a pattern, add the sentences of other tools that look like it to "leaves alone" in the test. New ways to change a board go through `commit` in `store.ts`, or they cannot be undone.
