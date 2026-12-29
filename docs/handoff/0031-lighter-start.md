# 0031: Lighter start, name and date, Excel, more services

**Changed:** The site starts faster ([decision 0031](../decisions/0031-lighter-start.md)). A name and date can go on a photo (`tools/photo/caption.ts`). Statistics and the board open .xlsx. Nine more services, fees for passport and citizenship, and the 77 district offices (`tools/services/districts.ts`). The calendar tells an age, and the calculator knows VAT.

**Left to do:**

- Water connection: no official list of papers could be read. The letter for it exists.
- Driving licence fees: the police pages and the news disagree, and provinces set their own.
- `scripts/check-links.mjs` does not open the 77 district addresses.
- Building permit and house tax show the list of one municipality each.

**How to test it:** `pnpm vitest run`, then `pnpm e2e`. By hand: "photo ma naam Ram Thapa ra miti lekhideu", "kaski ko cdo office", "mero umer 2055/3/12", and drop an Excel file.

**Watch out for:**

- If you change the greeting, the chips or the layout of the home page, change `apps/web/index.html` too. The tests say so.
- A surname can look like a verb: "thapa" also means "add". See `PUT` in `tools/photo/read.ts`.
- The button rows on the home page must not sit on the edge of a common phone width, or they wrap differently from one phone to the next. `Mukta Wait` and `Baloo Wait` in `style.css` stand in until our fonts arrive, scaled to the same width.
