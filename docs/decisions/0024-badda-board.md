# 0024: Badda Board

23 Dec 2026. Accepted. From Dipesh's project vision: a canvas of transparent bubbles joined by pipes, where a connection is never only a line.

**Information first, drawing second.** `tools/board/graph.ts` holds things (with named facts), and bonds with one of six meanings: goes with, has, comes before, needs, looks after, gives to. Places are kept apart, in `flat`. Mind map, flowchart, timeline and groups are four ways to lay out the same information, and changing the look never changes it. A 3D view would add a second set of places beside `flat`.

**Because pipes mean something, the board can answer.** What does this need, what waits for it, who looks after it, what comes first. When things wait for each other in a circle, Badda says so at once.

**Sentences, by rules.** `ask.ts` reads English, romanized Nepali and Devanagari. No language model, no internet. "Create a mind map about X" puts X in the middle and asks what goes around it, because Badda does not invent content. A language model could fill it in later, as an extra someone switches on.

**Two additions to the contracts:**

- `ToolViewProps.hear`: a tool that people work in for a while gets the next sentence first, and answers false when it is about something else. Without it, every sentence would open the tool again.
- `Platform.shelf`: the browser's own database (IndexedDB), for things too big for settings, such as photos on a board.

**`plainlyOther`** in the router: with a file in the box, a sentence that another tool is certain about goes to that tool. "1200 ma 13% jod" joined PDFs before.

**Drawn without a library.** Boxes are HTML, so words wrap and screen readers work. Pipes are SVG. The saved picture is painted from the same paths. All of it loads only when a board is opened.

We considered tldraw (its licence asks for a paid key), Excalidraw and Konva (large, and the pipes, meanings and sentences would still be ours to write).
