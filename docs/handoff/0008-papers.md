# 0008: Research papers

**Changed:** New tool `papers` and new slot `papers`. The site's security header now lets the app talk to `api.openalex.org` and `api.crossref.org`, and nowhere else.

**Left to do:** Try it on the live site. Decide on a key or our own index before launch ([decision 0008](../decisions/0008-papers.md)). University libraries that OpenAlex does not cover.

**How to test it:** `pnpm check` and `pnpm e2e` use recorded answers and never touch the internet. By hand, on the live site: "landslide ko research paper khoja", then save two papers and open the .ris file in Zotero.

**Where things are:**

| File | Job |
| --- | --- |
| `packages/engines/src/papers/openalex.ts`, `crossref.ts` | One per catalogue: builds the address, turns a record into a `Paper` |
| `.../clean.ts` | Removes markup, checks links, joins duplicates, puts free ones first |
| `.../engine.ts` | Decides whom to ask, and what to do when one is busy |
| `tools/papers/cite.ts` | APA, RIS and BibTeX |

**Watch out for:**

- Everything in a record is somebody else's text. It goes on screen as plain text only, and only http(s) addresses become links (`link` in `clean.ts`).
- Crossref wants one search a second, so its searches wait in a queue.
- Crossref ignores "Nepal" if other words match, so `isNepal` checks its general results.
- Some journals file a college as a writer, or write names in two scripts. `isPlace` and `oneScript` deal with that. There will be more surprises.
- `tests/papers/recorded.json` is real. If a catalogue changes its format, record it again; do not adjust it by hand.
- `EXAMPLE=1 pnpm vitest run tests/papers.test.ts` rebuilds the saved example from it.
