# 0018: The same lists on all your devices, without an account

22 Dec 2026. Accepted.

| Choice | Why | Instead of |
| --- | --- | --- |
| One code of 25 letters and digits (125 random bits) | Nothing to sign up for, nothing to leak. It can be typed or sent as a link | An account and a password |
| The place on the server and the key both come from the code | The server sees a place name and locked bytes. It cannot get from the name to the code | Trusting ourselves |
| History, saved papers, spelling choices and language | They are small, and annoying to lose. Share links stay out, because they can delete files | Everything |
| Each device remembers the last copy it saw, and compares three ways | Additions and deletions on both sides are kept | Newest wins, which loses things |
| When a copy may be old, nothing counts as deleted | Cloudflare KV can answer with a copy up to a minute old. A deleted line may come back; a new one is never lost | Locks |
| Sent when Badda is left, checked when it opens | The free plan takes 1,000 writes a day for everyone | Sending every change |
| "Delete the locked copy" leaves a mark for 180 days | A phone that was off cannot bring the lists back | Only deleting |

Off until someone switches it on, and hidden where the site has no server. A code from another person would show them your history, so the page says to use only your own.

`tests/sync.test.ts` plays 3,000 random histories on three devices with crossed writes and old copies, and checks that nothing added is lost and that the devices end up the same.
