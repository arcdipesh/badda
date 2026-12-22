# 0019: Callbreak and Tin Guti

**Changed:** Two games that work offline, and the slot `card-ai`. "Game khelne" now offers all three games, because more than one fits; naming a game opens it. Two phrases moved from "opens Bagh-Chal" to "offers every game" in the routing tests for that reason.

**Left to do:** Keep a game when you leave the page. Marriage. Someone who plays Callbreak every week to say if Hard is hard.

**How to test it:** `pnpm vitest run tests/games.test.ts`, and `pnpm exec playwright test e2e/games.spec.ts` plays a whole deal.

**Watch out for:** Points are kept in tenths, so that 0.1 adds up exactly. Pass only `seenBy(state, player)` to the engine.
