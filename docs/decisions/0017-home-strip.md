# 0017: A tool may put a strip on the home page

22 Dec 2026. Accepted. Asked for by Dipesh.

A manifest may have `strip`, a small component that the home page shows above the tools. Pressing it opens the tool. The calendar uses it for today's Nepali date, tithi or holiday, and a clock.

- The home page still knows nothing about any tool. It draws every strip it finds, and keeps the place while one loads.
- The clock shows Nepal's day and time everywhere, and says "Nepal time" on a device set to another zone. It stops while nobody can see the page.
- A strip is for something worth a glance every day. It may not send a request, and it is not for news or ads.
