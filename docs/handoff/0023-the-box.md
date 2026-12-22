# 0023: The box takes files, and the site is live

**Changed:** Attach, drop and paste; requests that run on the file in the box; results that go back into it; suggestions from `quick`. The home page leads with the box. Cloudflare Workers serves the site, and "Live site" on GitHub checks it from outside.

**Left to do:** Text and spreadsheets made by tools do not go back into the box yet, only photos and PDFs. Excel files cannot be opened. A thread of turns, if people miss it.

**How to test it:** `pnpm exec playwright test e2e/box.spec.ts`, and `withFile` in `data/routing-tests.json` for sentences about a file.

**Watch out for:** A tool must call `made` when it has a result, and start by itself when `opened` and a clear request are there.
