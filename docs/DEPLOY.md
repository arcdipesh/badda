# Deploy

Badda is a folder of static files on Cloudflare Pages. No keys are stored in this repository.

1. In the Cloudflare dashboard, create a Pages project and connect `arcdipesh/badda`.
2. Set the build command to `pnpm build` and the output folder to `apps/web/dist`.
3. Add the environment variable `NODE_VERSION` with the value `22`.
4. Under Custom domains, add `badda.org`.

After that, every push to `main` updates the site and every pull request gets its own preview link.

`apps/web/public/_headers` holds the security policy and cache rules. The browser tests run with the same policy.

Raise `version` in the root `package.json` for each release: year, month, count, such as `2026.12.1`.
