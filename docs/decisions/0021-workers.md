# 0021: Cloudflare Workers, not Pages

22 Dec 2026. Accepted.

The first real deployment was made as a Worker, which is what the dashboard now offers first. It failed because the repository only had what Pages needs. Everything is in `wrangler.jsonc` now, and `functions/` is gone.

Gained: Cloudflare creates the storage on the first deploy, the AI needs no setup, and the limit on requests from one address is in the code, where before it was a rule to click together. Each deploy builds the app itself, so the dashboard needs no settings.
