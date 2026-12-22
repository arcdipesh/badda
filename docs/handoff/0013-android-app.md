# 0013: Android app

**Changed:** `apps/android`, the workflow `.github/workflows/android.yml`, `scripts/store.mjs` for store pictures, and `docs/PLAY.md`. The site serves `/.well-known/assetlinks.json` once `apps/android/fingerprints.json` has fingerprints in it.

**Left to do:** Everything in PLAY.md that needs the owner. Receiving files from other apps. Trying it on a real phone: so far it has only been built, never opened.

**How to test it:** Push a change under `apps/android` and look at the "Android app" run on GitHub. It checks the name, the Android version it asks for, and runs Android's own lint.

**Watch out for:**

- The app's version comes from the root `package.json`. Google refuses a number that is not bigger than the last.
- Never print or upload the signing key.
