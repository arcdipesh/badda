# Rules for AI agents

Read in this order: this file, `docs/STATUS.md`, the newest note in `docs/handoff/`, then the section of `CONTRIBUTING.md` for your task.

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
| `tools/<id>` | `@badda/core`, Preact, its own files |
| `apps/web` | Everything |

- Only `packages/platform` may use `navigator`, `localStorage`, `matchMedia` and similar.
- No `setInterval` polling and no `MutationObserver`. React to signals.
- Do not edit `apps/web` to add a tool. If you need to, the contract is missing something: write a decision record.
- Do not change `packages/core/src/contracts.ts` without a decision record in `docs/decisions/`.
- Do not switch off a lint rule, test or size limit to make a check pass.

## Look

Only blue, red and white, from the Nepal flag. Use the colour names at the top of `apps/web/src/style.css` and add no others. Red is for the one main action and for tigers.

## Never

- Send a person's file or text off the device.
- Add an LLM call, tracking or a new network request without a decision record.
- Commit secrets, or code copied from a private project. This repository is public.
- Claim something works on a device it was not tested on.

## When you finish a task

1. `pnpm check` passes.
2. Update `docs/STATUS.md`.
3. Add `docs/handoff/<number>-<short-name>.md` from `docs/handoff/TEMPLATE.md`.
