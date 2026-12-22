# Contributing to Badda

Pick something from [docs/STATUS.md](docs/STATUS.md), or open an issue first for anything bigger than a fix. Run `pnpm check` before you open a pull request.

## Add slang (no coding)

Edit `data/lexicon.json`. Add your spelling to the list of the word it means:

```json
"photo": ["foto", "tasbir", "your spelling here"]
```

Then add a phrase that uses it to `data/routing-tests.json`, so it keeps working.

## Change what Badda says (no coding)

Edit `data/replies.json`. Every line exists in three registers (`casual`, `friendly`, `formal`) and two languages. Badda is playful but always respectful: casual and friendly lines use the timi form ("gara", "deu", "timro"), formal lines use hajur. He never says ta or tero, also when someone says it to him. Keep the `{placeholders}`. `mood` picks the drawing that goes with the line. Badda may understand crude words but never says them.

## Add a tool

1. Create `tools/<id>/` with `manifest.ts` and `view.tsx`. `tools/units/` is a small example.
2. Export `manifest`, with a short `label`, an `icon` from `@badda/ui`, a `kind` (its pastel), an `order` on the home screen, an `id` equal to the folder name and at least three `examples`, including Nepali ones.
3. Export `View` from `view.tsx`. It receives `slots`, `lang`, `say` and `ctx`.
4. Does it work with files? Start by yourself when `opened` is there, hand results to `made`, and add `quick` actions for the box.
5. Add new phrases to `data/routing-tests.json` and a browser test to `e2e/`.

If the tool can recognise a phrase by its shape, such as a date or a sum, add `claims` to the manifest.

That is all: the app finds the folder by itself. A tool may import only `@badda/core`, `@badda/ui`, Preact and its own files. For anything heavy, ask an engine slot: `ctx.engines.run('image-codec', ...)`.

## Add or swap an engine

1. Create `packages/engines/src/<slot>/<engine>.ts` that exports an `EngineAdapter`. State its licence, version and download size.
2. Register it in `packages/engines/src/index.ts`.
3. Run the slot's tests. Every engine in a slot passes the same ones: `tests/routing.test.ts` for `intent`, `tests/math.test.ts` for `arithmetic`, `e2e/app.spec.ts` for `image-codec`.
4. To make it the default, change one line in `packages/engines/src/engines.config.ts`.
5. Add it to `docs/CREDITS.md`.

A new slot also needs its input and output types in `EngineIO` (`packages/core/src/contracts.ts`), a line in `engines.config.ts` and its own tests. Leave `fallback` empty for math and statistics, because they must never switch engines silently.

Allowed licences: Apache-2.0, MIT, BSD, ISC, MPL-2.0 and OFL for fonts. LGPL is fine only if the library stays in its own separate files with its licence beside them, like `heic/`. GPL, AGPL and non-commercial licences are not accepted.

Big files such as models go in `packages/engines/models/`, with their source, licence and checksum in the README there.

By contributing you agree that your work is licensed under Apache-2.0.
