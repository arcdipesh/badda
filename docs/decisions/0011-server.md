# 0011: One small server, for share links and feedback

22 Dec 2026. Accepted.

| Choice | Why | Instead of |
| --- | --- | --- |
| Files are locked on the phone (AES-GCM, 256 bits) and the key sits after # in the link | Browsers never send that part, so the server cannot open a file, or even see its name | Trusting ourselves |
| Workers KV | It deletes by itself when the time is up, needs no payment card, and stops at its limits instead of charging | R2, which asks for a card; a database |
| 1, 3 or 7 days, 10 MB, one file | 1 GB has to do for everyone | Long storage |
| Photos, PDF, text and Office files only, checked again by the person who receives it | A link on badda.org must not hand out programs | Any file |
| The phone that made a link holds a secret that can stop it | No accounts needed | A login |
| Feedback keeps six named fields and nothing else, for 180 days | Enough to teach Badda, too little to know anyone | Analytics |
| Without storage, feedback opens a public GitHub note | It works today | Hiding the button |
| Everything is behind `BADDA_API=1` at build time | No request at start just to find out | Asking the server on every visit |

What this does not protect against: someone who gets the link can open the file, and a person who controls badda.org could publish a changed app that sends keys away. The code is public so that others can check.

Only Badda's own pages may write: the server compares the `Origin` header. A script can fake that, so the live site also needs the rate limiting rule in DEPLOY.md.
