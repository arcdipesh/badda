# The iPhone app and the App Store

`apps/ios` is a small native app that carries the whole web app inside it. It works from the first launch without internet. Compared with adding the site to the home screen, it can also open photos, PDFs and tables from other apps, and it saves files through the iPhone's own share sheet.

GitHub builds it on a Mac and tests it in a simulator whenever `apps/ios` changes. Nobody has run it on a real iPhone yet.

## What it cannot do

- **Share links, "Your other devices", feedback to our storage and "Ask an AI"** are off in this app. They belong to badda.org, and the app does not talk to it. Feedback opens GitHub.
- **Updates to the site do not reach it by themselves.** Each new version has to go through the App Store.
- **Speaking** depends on whether iOS allows it inside an app. The button hides itself when it does not.

## Before you start

- An Apple Developer account: $99 a year. Apple checks your identity.
- A Mac with Xcode, for the signature and the upload. GitHub's Mac can do it too, once the account exists.
- **Apple may say no.** App Review guideline 4.2 turns away apps that are only a website in a frame. This one works offline and takes files from other apps, which helps, but only Apple decides.
- **Two licences to settle first.** The Nepali word list is CC BY-SA 4.0, which does not allow copy protection on top of it, and App Store apps have some. Either ask its authors, or leave the list out of this app and with it Nepali typing. The LGPL photo opener is already left out: iPhones open HEIC photos by themselves.

## Steps

1. On the Mac: `brew install xcodegen`, `pnpm install`, `./apps/ios/build.sh`, then open `apps/ios/Badda.xcodeproj`.
2. Choose your team under Signing. The name of the app is `org.badda.app`.
3. Plug in an iPhone and press Run. Try: scan a page, save a PDF, open a photo from Photos with Badda, talk to Badda, use it in flight mode.
4. Product, Archive, then Distribute. Send it to TestFlight first.
5. In App Store Connect, answer the privacy questions with "Data not collected", which is true for this app. It uses only the encryption that iOS has built in.
