# 0030: A photo editor, and no side bar

29 Dec 2026. Accepted. Dipesh found that photo editing did not work properly, and asked for a full-screen home page on computers too.

**Before,** the Photo tool could only resize, turn and convert. "Crop gara", "ujyalo banau" and "black and white" ended at "which one did you mean". Each request also started from the last JPG, so quality went down with every step.

**Now:**

- A photo stays open while people talk about it, through `hear`. Every change is kept as a list of values (`Edit`) and worked out again from the original.
- Sizes, formats and passport size in words are still new requests, about the result.
- A photo that nothing was asked of is handed back as the same file. Opening Photo no longer makes it 200 KB without being asked: only "sano banau" does (the slot `less`).
- The screen shows a copy of at most 1100 pixels while something moves, then the finished file itself.
- Background removal has a brush, because the model works at 320 dots and leaves scraps.
- No new library. Turning and cropping are done by the canvas, light and colour by `adjust` in `tools/photo/edit.ts`.

**Layout.** From 60rem the navigation is one slim row at the top, on every page. On the home page the date and the two switches share that row. Phones keep the tabs at the bottom. A tool that puts its picture in `.studio` gets the wide page, with controls beside the picture.

We considered finding the face for passport photos. It needs another model to download, so for now the frame starts near the top and people move it.
