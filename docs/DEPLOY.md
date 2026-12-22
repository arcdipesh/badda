# Deploy

Badda runs on Cloudflare Workers: a folder of static files, and one small server under `/api/` for share links, feedback, "Your other devices" and the AI second look. `wrangler.jsonc` holds every setting. No keys are stored in this repository.

1. In the Cloudflare dashboard, under Workers & Pages, create a Worker from the repository `arcdipesh/badda`. Name it `badda`.
2. Leave the build command empty and the deploy command as `npx wrangler deploy`. If a build command is already there, it does no harm.
3. Under Settings, Domains & Routes, add `badda.org`.

After that, every push to `main` updates the site.

## What Cloudflare sets up by itself

| Binding | For | Free each day |
| --- | --- | --- |
| `BADDA`, KV storage | Share links, feedback, "Your other devices" | 1,000 writes, 1 GB in all |
| `AI`, Workers AI | The second look at requests Badda missed | 10,000 neurons, about 1,000 requests |
| `LIMIT` | At most 60 requests a minute from one address in one place | Everything |

On the free plan each stops at its limit and Badda says it is busy; nothing is charged. On a paid plan Cloudflare charges for more AI, so set a spending limit there.

The switch "Ask an AI" is in Settings and off for everyone until they turn it on. After changing the model in `worker/cloudflare.ts`, try it: GitHub, Actions, "Live site", with the box for the AI ticked.

## Checking the live site

GitHub, Actions, "Live site", Run workflow. It opens the real address as an Android phone and an iPhone, tries offline use, a paper search, a share link and two devices, and deletes what it made.

## Reading the feedback

In the dashboard, open the KV namespace and search for keys that start with `feedback/`. Or, for a list of everything with the words in it:

```sh
npx wrangler kv key list --namespace-id <id> --prefix feedback/ --remote
```

Notes delete themselves after 180 days.

## If someone reports a share link

The files are locked, so nobody can look inside without the link. To take one down, delete the key `share/<id>`, where `<id>` is the part of the link between `share/` and the dot.

## The Android app

See [PLAY.md](PLAY.md).

## Checking it on your computer

`BADDA_API=1 pnpm build && BADDA_API=1 pnpm preview` runs the site with the same server code, in memory. For Cloudflare's own runtime, `npx wrangler dev --port 4173`, then `pnpm e2e e2e/server.spec.ts`.

`apps/web/public/_headers` holds the security policy and cache rules. The browser tests run with the same policy.

Raise `version` in the root `package.json` for each release: year, month, count, such as `2026.12.1`.
