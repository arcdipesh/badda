# 0011: Nepali typing

**Changed:** New tool `typing` and new slot `translit`. Files in `/nepali/` are kept for offline use after the first time.

**Left to do:** A list of place and personal names with a clear licence. Preeti to Unicode, if people ask.

**How to test it:** `pnpm vitest run tests/typing.test.ts` and `pnpm e2e e2e/typing.spec.ts`.

**Where things are**, all in `packages/engines/src/translit/`: `readings.ts` (what letters can mean), `search.ts` (tries them against the list), `forms.ts` (verbs, and our own spellings), `context.ts` ("ma", "pani"). `python3 scripts/nepali-words.py <nep-type>` rebuilds the data.

**Watch out for:**

- Do not add data from Aksharantar.
- NepType asks that its test sentences are never used for tuning. Two of its files were looked at here to find patterns; use new sentences for that from now on, and none of their answers may go into the data.
- A person's own choices live in the setting `typing.choices`, except for "ma" and "pani".
