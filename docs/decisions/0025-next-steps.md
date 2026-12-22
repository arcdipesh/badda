# 0025: Suggestions that fit the file

23 Dec 2026. Accepted. Dipesh asked for suggestions that change with the kind of file and with what can be done next.

**Before,** every photo got the same buttons in the same order, and a tool never offered itself again after a job.

**Now** Badda looks at the file on the device (`packages/core/src/facts.ts`): size, dimensions, whether it shows writing, whether it is see-through, how a text starts, and which tool has just made it. Each quick action can say how well it suits that, with `when` in its manifest. The best six are offered. An action that was just done, or would change nothing, answers 0.

**`looksWritten`** counts thin dark strokes on light, colourless ground in a small copy of the photo. It is a hint for the order only, never a reason to refuse anything. It took a tray of coins for writing.

**The tools keep the judgement.** The app has no list of which step follows which, so a new tool brings its own.

When you add a quick action, give it a `when` and add a row to `tests/suggest.test.ts`.
