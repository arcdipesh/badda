<img src="brand/mascot/ready.svg" alt="Badda greeting you with a namaste" width="220">

# Badda

Handy tools for Nepal that run on your own phone or computer. Give Badda a file or a question, and say what you want in English, Nepali or slang:

> badda, 8 aana lai ropani ma badaldeu ta

- **Private.** Files are handled on the device. The few things that need the internet, such as finding papers, speaking or making a share link, say what they send before they send it.
- **Offline.** After one visit, Badda works without internet. Reading text, opening PDFs and removing backgrounds need one online use first, and finding papers needs the internet each time.
- **Same input, same answer.** No LLM, unless you switch on one that may only suggest a tool. Every result names the engine that made it.
- **One app everywhere.** Android, iPhone, desktop and any modern browser.

Today Badda handles photos, backgrounds, scans, PDFs, printed text and QR codes, sums, algebra and calculus with steps, statistics, research papers about Nepal, land and everyday units, Nepali dates, and three games: Bagh-Chal, Callbreak and Tin Guti. [docs/STATUS.md](docs/STATUS.md) says what works today and [docs/PLAN.md](docs/PLAN.md) says what comes next.

## Run it

You need Node 22 or later and pnpm 10.

```sh
pnpm install
pnpm dev        # http://localhost:5173
pnpm check      # types, lint, tests, build, size limits
```

Browser tests need a one-time download:

```sh
pnpm exec playwright install chromium
pnpm e2e
```

## Find your way around

| Folder | What is in it |
| --- | --- |
| `tools/` | One folder per tool |
| `packages/engines/` | The libraries behind the tools, one folder per slot |
| `packages/core/` | Contracts, slang cleaner, router, engine host, land units |
| `packages/platform/` | The only code that knows which device it is on |
| `packages/ui/` | Icons |
| `apps/web/` | The app shell |
| `apps/android/`, `apps/ios/` | The store apps around it |
| `brand/` | Mascot, logo and the rules for using them |
| `data/` | Slang, Badda's lines, test phrases |

## Contribute

Slang and reply lines need no coding: see [CONTRIBUTING.md](CONTRIBUTING.md). AI agents start at [AGENTS.md](AGENTS.md).

## Licence

The code is [Apache-2.0](LICENSE). One optional part, the HEIC opener, is LGPL and kept in separate files: see [docs/CREDITS.md](docs/CREDITS.md). The Badda name, logo and mascot are not open source: see [brand/README.md](brand/README.md). Third-party parts are listed in [docs/CREDITS.md](docs/CREDITS.md).
