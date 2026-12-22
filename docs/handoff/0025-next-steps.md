# 0025: Suggestions that fit the file

**Changed:** Quick actions have `when` ([decision 0025](../decisions/0025-next-steps.md)). The Photo tool turns photos and makes passport size (35 × 45 mm, 413 × 531 pixels). Text read from a photo goes back into the box.

**Left to do:** Cropping by hand. Looking inside a PDF, to offer reading or splitting by what is in it. Next steps after sums and dates, which make no file.

**How to test it:** `pnpm vitest run tests/suggest.test.ts` and `pnpm exec playwright test e2e/box.spec.ts`.
