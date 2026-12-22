# 0004: Background removal and the brand

**Changed:** New tool and slot `cutout`. The app now follows Dipesh's brand kit: mascot with nine moods, logo, icons, three colours, bottom tabs, a history page and a "which one did you mean" screen. The artwork in `brand/` is copied unchanged from his design canvas.

**Left to do:** Time the cut-out on a real phone. Draw the Nepali wordmark once its spelling is settled.

**How to test it:** `pnpm check` and `pnpm e2e`. By hand: "yesko bg hataideu" with a portrait, then change the colour. Turn on dark mode. Switch off the internet and try a tool you have not used yet.

**Watch out for:**

- The model's mask is 320 dots wide. `tools/cutout/refine.ts` fits it to the photo's real edges.
- `_headers` turns on cross-origin isolation, so ONNX Runtime can use several threads. Anything loaded from another site will be blocked.
- ONNX Runtime starts its threads from our own worker file. The `em-pthread` check in `u2netp.worker.ts` stops them from taking our jobs; without it the tool hangs.
- Each line in `data/replies.json` has a `mood`, which must be a drawing in `brand/mascot`.
- In dark mode the page is blue, so crimson always needs a white edge.
