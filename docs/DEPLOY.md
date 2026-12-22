# Deploy

Badda is a folder of static files on Cloudflare Pages, with one small function for share links, feedback and keeping someone's devices the same. No keys are stored in this repository.

1. In the Cloudflare dashboard, create a Pages project and connect `arcdipesh/badda`.
2. Set the build command to `pnpm build` and the output folder to `apps/web/dist`. Leave the root folder empty, so that `functions/` is found.
3. Add the environment variable `NODE_VERSION` with the value `22`.
4. Under Custom domains, add `badda.org`.

After that, every push to `main` updates the site and every pull request gets its own preview link.

## 5. Switch on share links and feedback

Share links and "Your other devices" stay hidden, and feedback goes to GitHub, until this is done.

1. Under Storage & databases, open KV and create a namespace called `badda`.
2. In the Pages project, under Settings, Bindings, add a KV namespace binding. The variable name must be `BADDA`.
3. Add the environment variable `BADDA_API` with the value `1`.
4. Deploy again. A Share button appears on the home screen.
5. Under the domain's Security rules, add a rate limiting rule: path starts with `/api/`, 20 requests in 10 seconds from one address, then block. It keeps one person from using up the day's limit.

The free plan stores 1 GB and takes 1,000 writes a day. At the limit Badda says it is busy; nothing is charged.

## 6. Switch on the AI second look (optional)

1. In the Pages project, under Settings, Bindings, add a Workers AI binding. The variable name must be `AI`.
2. Add the environment variable `BADDA_AI` with the value `1`, and deploy again. A switch appears in Badda's Settings, off for everyone.

It uses the free 10,000 neurons a day. On the Workers Free plan it stops there. On a paid plan Cloudflare charges for more, so set a spending limit first.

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

`BADDA_API=1 pnpm build && BADDA_API=1 pnpm preview` runs the site with the same server code, in memory. For Cloudflare's own runtime:

```sh
BADDA_API=1 pnpm build
npx wrangler pages dev apps/web/dist --kv BADDA --port 4173
pnpm e2e e2e/server.spec.ts
```

`apps/web/public/_headers` holds the security policy and cache rules. The browser tests run with the same policy.

Raise `version` in the root `package.json` for each release: year, month, count, such as `2026.12.1`.
