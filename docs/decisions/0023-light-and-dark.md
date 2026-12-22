# 0023: Light, dark, or the same as the device

22 Dec 2026. Accepted. Asked for by Dipesh.

The home page has two switches beside the date: the language, written in the one it leads to, and light or dark. Settings has a third choice, the same as the device, which is where everyone starts.

`Platform.dark` tells what the device wants, because only `packages/platform` may ask it. The dark colours stand twice in `style.css`, once for the device and once for the person; a test keeps them equal.
