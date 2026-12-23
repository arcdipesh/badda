# 0029: Lok Sewa

**Changed:** New tool `tools/loksewa`. "Lok sewa …" now opens it, and the entry in Sarkari sewa leads there too. See [decision 0029](../decisions/0029-lok-sewa.md).

**Left to do:**

- Someone who teaches for Lok Sewa reads `bank.ts`, the Nepali above all.
- Compare Kharidar, Nayab Subba, Section Officer and level 4 with the Commission's own files, then set `official`.
- The time for the first paper of Section Officer: sources say one hour or one and a half.
- Add dates to `COMING` when a new notice comes out. Every new notice needs a person: nothing is fetched.
- English, Nepali grammar and current affairs.

**How to test it:** `pnpm vitest run tests/loksewa.test.ts` and `pnpm exec playwright test e2e/loksewa.spec.ts`.
