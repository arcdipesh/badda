# 0022: iPhone app

**Changed:** `apps/ios`, built and tested on GitHub's Mac. `packages/platform` listens for files that the app hands over.

**Left to do:** A real iPhone. The word list's licence, the Apple account and the store pages: see [IOS.md](../IOS.md).

**How to test it:** On a Mac, `./apps/ios/build.sh`, then run the tests in Xcode. Without one, push to the branch `ios-app` and read the "iPhone app" run on GitHub.

**Watch out for:** The app starts `badda://app/` and has no service worker. Anything that needs one, or the server, must stay hidden there.
