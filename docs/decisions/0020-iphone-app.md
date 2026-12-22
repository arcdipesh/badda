# 0020: The iPhone app carries the site inside it

22 Dec 2026. Accepted.

| Choice | Why | Instead of |
| --- | --- | --- |
| About 250 lines of Swift around `WKWebView` | Nothing to keep up to date but Apple's own parts | Capacitor 9: a second toolchain, Node 24, and plugins for things iOS does already |
| The built site is inside the app, at `badda://app/` | Works offline at once, does not wait for badda.org, and stands a better chance in review | A frame around the live site, as on Android |
| Made with XcodeGen from `project.yml` | A project file that people can read and merge | Committing an Xcode project |
| Tested inside a simulator by GitHub, on an Intel Mac because the others were fully booked | We have no Mac | Hoping |
| iOS 17 and later | Its browser opens HEIC photos, so the LGPL opener can stay out of the App Store | Supporting older phones, which can use the site |

The page learns of files from other apps through one event, `badda-opened`, that `packages/platform` listens for. Nothing else in the web app knows about the shell.
