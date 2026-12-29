# 0030: Photo editor and the full-screen home

**Changed:** The Photo tool is an editor, Remove a background has a brush, and the side bar on computers is gone. See [decision 0030](../decisions/0030-photo-editor.md).

**Left to do:**

- Name and date on a photo, as many forms ask for.
- Try the crop corners, sliders and brush with fingers on a real phone, and a 12-megapixel photo on a cheap one.
- A blurred background behind a person (the cut-out and `adjust` together).

**How to test it:** `pnpm vitest run tests/photo.test.ts` and `pnpm exec playwright test e2e/photo.spec.ts`. By hand: drop a photo, say "ali ujyalo gara", then "crop gara", then "undo".

**Watch out for:**

- `turn` and `flip` act on what is on the screen, so the kept part and the angle change with them. The tests follow one corner of the photo through every order.
- Words for looks are in `tools/photo/read.ts`. `OTHERS` keeps away sentences about backgrounds, papers and PDFs.
- The styles start with `.studio`. Without it they reach the board and the charts, which use some of the same class names.
- Before pushing, also try `e2e/board.spec.ts` at the size of an iPhone. Only GitHub does that by default.
