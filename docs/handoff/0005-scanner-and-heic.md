# 0005: Scanner and HEIC

**Changed:** New tool `scan`. New slots `scan-edges` and `heic`. Every photo tool now opens files with `openPhoto` from `@badda/core`, which falls back to libheif for iPhone photos.

**Left to do:** Test with real papers and a real iPhone. Share links, once the site is online.

**How to test it:** `pnpm check` and `pnpm e2e`. By hand: scan two papers on different tables, drag a corner, turn a page, switch the look, save the PDF. Scan an ID card and check that its photo looks natural.

**Watch out for:**

- Use `openPhoto`, not `createImageBitmap`, for files people choose.
- `SURE` in `tools/scan/run.ts` decides when Badda claims to have found a page. Real pages scored 0.84 or more, and photos without one 0.58 or less.
- `pageShape` in `warp.ts` works out the true width and height of a tilted page. Close to A4 counts as A4.
- In `look.ts` the clean look tells pictures from shadows by colour: a shadow darkens all colours alike.
- `during` in the view runs one job at a time. Without it a double tap adds a page twice.
