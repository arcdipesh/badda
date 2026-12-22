# 0002: Photo tool and everyday math

**Changed:** `tools/photo-compress` became `tools/photo` with resize and format change. New tools: `calculator`, `units`, `dates`. New engine slot: `arithmetic`. Recent requests on the home screen. Manifests can now have `claims` ([decision 0002](../decisions/0002-claims.md)).

**Left to do:** HEIC, and trying everything on real phones.

**How to test it:** `pnpm check` and `pnpm e2e`. By hand: "1 lakh 20 hajar ko 13%", "10 tola kati gram", "2072-01-12 lai AD ma", "photo 300x400 100kb".

**Watch out for:**

- `packages/core/src/calendar/bs-months.ts` is data. Change it only when an official calendar differs, and say which one.
- A percentage after plus or minus is taken of the left side: 1200 + 13% is 1356.
- jSquash cannot write PNG here, so PNG always falls back to the browser engine.
