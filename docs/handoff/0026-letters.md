# 0026: Nibedan

**Changed:** New tool `tools/letter`. See [decision 0026](../decisions/0026-letters.md).

**Left to do:** A native reader should check every sentence in `letters.ts`. A Word file. Municipality names in Nepali (comes with N3). More names in `names.ts`, which the typing tool could use too.

**How to test it:** `pnpm vitest run tests/letter.test.ts` and `pnpm exec playwright test e2e/letter.spec.ts`.

**To add a letter:** one entry in `KINDS`, and a line in `read.ts` for how people ask for it. The tests check that it uses every field it asks for, in both languages.
