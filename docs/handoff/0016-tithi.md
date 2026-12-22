# 0016: Tithi

**Changed:** `packages/core/src/calendar/tithi.ts` works out the lunar day; the calendar and the converter show it. "ekadashi kahile ho" and "purnima kahile" open the next one.

**Left to do:** Someone who keeps a printed 2083 patro to compare a few months. Lunar month names, and the days between that have none (adhik maas).

**How to test it:** `pnpm vitest run tests/tithi.test.ts`: 13 festivals of 2083 fall on their tithi.

**Watch out for:** The numbers in `TURNS` come from the book and one known correction. Do not tune them to single days that look wrong; see [decision 0014](../decisions/0014-tithi.md) for how they were checked.
