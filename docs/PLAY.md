# The Android app and the Play Store

`apps/android` is a thin frame around badda.org (a Trusted Web Activity). It shows the site full screen in the phone's own browser, so every tool, and every update to the site, is in the app at once. It asks for no permissions of its own.

GitHub builds it whenever it changes. The test version is under Actions, "Android app", in the file `badda-test-apk`. It can be installed by hand, but shows a browser bar at the top until step 4 is done.

## Before you start

- badda.org must be online ([DEPLOY.md](DEPLOY.md)).
- A Google Play developer account: $25, once. Google checks your identity.
- New personal accounts must run a closed test with at least 12 people for 14 days in a row before the app can go public. Collect their Gmail addresses early.

## Steps

1. **Make the upload key** on your own computer, and keep two copies somewhere safe. Do not put it in the repository, and do not send it to anyone.

   ```sh
   keytool -genkeypair -v -keystore badda-upload.jks -alias upload -keyalg RSA -keysize 4096 -validity 10000
   base64 -w0 badda-upload.jks > badda-upload.txt
   ```

   On a Mac, use `base64 -i badda-upload.jks -o badda-upload.txt`.
2. **Give it to GitHub:** in the repository's Settings, Secrets and variables, Actions, add `BADDA_KEY_BASE64` (what is in `badda-upload.txt`) and `BADDA_KEY_PASSWORD`. Then delete `badda-upload.txt`.
3. **Build the store version:** Actions, "Android app", Run workflow. Download `badda-store-bundle`. In the Play Console, create the app and upload the file under Testing, Closed testing. Let Google manage the app signing key.
4. **Join the app and the site:** in the Play Console, open the app signing page and copy both SHA-256 fingerprints (app signing key and upload key) into `apps/android/fingerprints.json`:

   ```json
   ["AB:CD:...", "12:34:..."]
   ```

   Push it. The site then serves `/.well-known/assetlinks.json`, the browser bar goes away, and share links open in the app.
5. **Fill in the store page** from the texts below, with the pictures in `apps/android/store`.
6. After 14 days with 12 testers, apply for production.

A new version is needed only when something in `apps/android` changes, or once a year when Google raises the Android version it asks for.

## Store texts (drafts)

**Name:** Badda: Nepali tools

**Short description (80 letters at most):** Photos, PDF, Nepali typing, patro, land units, maths and Bagh-Chal. Offline.

**Full description:**

> Badda is a set of handy tools for Nepal. Type or say what you need, in English, romanized Nepali or नेपाली, and he opens the right one.
>
> • Photos: make them smaller, resize, change the format, remove the background
> • Scan papers to PDF; join, split and shrink PDFs
> • Read printed Nepali and English from a photo
> • Type Nepali with English letters
> • Nepali calendar with public holidays, and BS to AD dates
> • Ropani, aana, bigha, kattha and dhur
> • Calculator with lakh and crore, algebra and calculus with steps, statistics for students
> • Research papers about Nepal
> • Bagh-Chal against Badda, at three levels
>
> Your files stay on your phone. No account, no ads. Most tools work without internet after the first use. Badda is open source.

**Category:** Tools. **Privacy policy:** https://badda.org/privacy.html

## Data safety form (draft; check it against `privacy.html` before you send it)

| Google asks | Answer | Why |
| --- | --- | --- |
| Does the app collect or share user data? | Yes | Share links and feedback |
| Files and docs, photos | Collected, optional, for app functionality | Only the locked copy behind a share link, for 7 days at most |
| Other user-generated content | Collected, optional, for app functionality | Feedback the person writes |
| In-app search history | Shared, optional, for app functionality | Paper searches go to OpenAlex and Crossref |
| Voice or sound recordings | Read Google's definitions and decide | The browser, not Badda, handles speech and may send it to its maker |
| Encrypted in transit? | Yes | HTTPS |
| Can people ask for deletion? | Yes | Links can be stopped; feedback deletes itself after 180 days |

If share links and feedback are not switched on when you publish, leave them out.
