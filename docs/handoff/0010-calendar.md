# 0010: Nepali calendar

**Changed:** The dates tool shows a BS month like a wall calendar, with the AD day in each square and the public holidays of 2083. Questions such as "dashain kahile ho" open the day.

**Left to do:** Tithi (lunar days) and the 2084 holidays, once the Ministry of Home Affairs publishes them, usually in Falgun.

**How to test it:** `pnpm e2e e2e/calendar.spec.ts`. The unit tests check that each holiday's BS date is the AD date printed beside it in the notice.

**Watch out for:**

- Add a year in `tools/dates/holidays.ts` only from the Gazette notice, with both dates, from two copies.
- `only` marks a day off for some people. It gets a line under the number instead of red.
- Tithi needs a table or a proper calculation checked against a published panchanga. Do not guess it from the moon's phase.
