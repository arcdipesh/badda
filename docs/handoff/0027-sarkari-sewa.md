# 0027: Sarkari sewa

**Changed:** New tool `tools/services`, and `ask` in the contracts. See [decision 0027](../decisions/0027-sarkari-sewa.md).

**Left to do:** Compare these four with the offices themselves, since only news or a guide could be read: driving licence, police report, attestation, NOC. Electricity, water, birth and marriage registration, fees. Links to the 77 district offices.

**How to test it:** `pnpm vitest run tests/services.test.ts` and `pnpm exec playwright test e2e/services.spec.ts`.

**To change an entry:** read its source again, change the words in both languages, and set `checked` to today. Do not change `checked` without reading the source.
