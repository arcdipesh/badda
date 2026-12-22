# 0013: Files from other apps

22 Dec 2026. Accepted.

| Choice | Why |
| --- | --- |
| Android's share sheet sends a form to `/open`. The offline worker catches it and keeps the files on the device | That is how the web share target works. Nothing reaches the server |
| Badda asks what to do, and offers only tools that take those files | A photo fits six tools. Guessing would annoy |
| Tools say what they take with `opens` and `opensMany` in their manifest, and get the files as `opened` | No tool is named in the shell |
| `Platform.onOpened` hides the two ways in: the share sheet and a computer's "Open with" | Tools and shell stay the same on each device |

The site's manifest and the Android manifest both list the file types. Change them together.
