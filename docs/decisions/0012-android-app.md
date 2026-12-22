# 0012: The Android app is a frame around the site

22 Dec 2026. Accepted.

| Choice | Why | Instead of |
| --- | --- | --- |
| Trusted Web Activity with Google's Android Browser Helper | One codebase. The site's updates reach the app at once, and offline use, camera and microphone work as in the browser | Capacitor: a second copy of the app inside the package, released by hand |
| Written fresh | Kitta's launcher is private code, and this repository is public | Copying it |
| Built by GitHub | Anyone can check what is in the app, and nobody needs Android tools | Builds on one laptop |
| Signed only on request, with a key that lives in GitHub's secret store | A pull request can never reach it | A key in the repository |

The app needs Chrome or another browser that supports this. Without one it opens the site in a browser tab.
