# 0021: AI second look

**Changed:** `/api/understand` and a switch in Settings. See [decision 0019](../decisions/0019-ai-second-look.md).

**Left to do:** Try it on the live site with the phrases in `data/routing-tests.json`, and compare a few models.

**How to test it:** `pnpm vitest run tests/helper.test.ts` and `pnpm exec playwright test e2e/helper.spec.ts`. Both use a stand-in for the model.

**Watch out for:** The server keeps its own list of tools, `TOOLS`. A test fails when a manifest's summary changes and the list does not.
