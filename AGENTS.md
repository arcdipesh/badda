# Rules for AI agents

Read in this order: this file, `docs/STATUS.md`, the newest note in `docs/handoff/`, then the section of `CONTRIBUTING.md` for your task.


**The core idea:** people talk to Badda in one box, with words, voice and files, and he does it. They should not have to look for a tool. Whatever you build must work from the box first: see [decision 0022](docs/decisions/0022-the-box-leads.md).

## Commands

```sh
pnpm install
pnpm check      # must pass before you finish
pnpm e2e        # must pass if you changed anything a person can see
```

Set `CHROMIUM_PATH` to use a browser that is already installed.

## Boundaries (the linter enforces the imports)

| You are in | You may import |
| --- | --- |
| `packages/core` | Nothing else from Badda |
| `packages/engines`, `packages/platform` | `@badda/core` |
| `packages/ui` | `lucide-preact` |
| `packages/server` | Nothing. `worker/cloudflare.ts` connects it to Cloudflare |
| `tools/<id>` | `@badda/core`, `@badda/ui`, Preact, its own files |
| `apps/web` | Everything |

- Only `packages/platform` may use `navigator`, `localStorage`, `matchMedia` and similar.
- No `setInterval` polling and no `MutationObserver`. React to signals.
- Do not edit `apps/web` to add a tool. If you need to, the contract is missing something: write a decision record.
- Do not change `packages/core/src/contracts.ts` without a decision record in `docs/decisions/`.
- Do not switch off a lint rule, test or size limit to make a check pass.

## Look

Read `brand/README.md` before you change anything people see. In short: grey pages with pastel surfaces, solid blue for the one main action, rose only for what cannot be undone, and icons only from `@badda/ui`. Never redraw or recolour the mascot or logo.

## Never

- Send a person's file or text off the device, unless they pressed a button that says so, right there on the screen. Today that is paper search, speaking, share links, feedback, "Your other devices" and the AI switch in Settings. Keep `apps/web/public/privacy.html` true.
- Add an LLM call, tracking or a new network request without a decision record.
- Commit secrets, or code copied from a private project. This repository is public.
- Claim something works on a device it was not tested on.

## When you finish a task

1. `pnpm check` passes.
2. Update `docs/STATUS.md`.
3. Add `docs/handoff/<number>-<short-name>.md` from `docs/handoff/TEMPLATE.md`.
