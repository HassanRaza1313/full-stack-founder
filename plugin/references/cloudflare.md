# Building a Next.js app for Cloudflare Workers

The build uses the OpenNext adapter. Checked on Windows 10 on 2026-12-21 with `@opennextjs/cloudflare` 1.21.2, Next.js 16.5.2, Wrangler 4.172.1 and pnpm 12.

**Once per product,** as one commit (an install and a settings change, not product code). Read each file below first if it exists, and add to it: never replace what's there. A `wrangler.toml`, a `wrangler.jsonc` for another app or another host's settings (`vercel.json`, `netlify.toml`) means it may already be live somewhere: stop and ask.
1. Install in the web app: `@opennextjs/cloudflare`, and `wrangler` as a development tool. The adapter names the oldest Next.js it takes: move up a patch version if it asks. The newest Wrangler may need a newer Node.js than this computer has: then pin the newest one that runs here.
2. `open-next.config.ts`: `export default defineCloudflareConfig();`, imported from `@opennextjs/cloudflare`.
3. `wrangler.jsonc`: `name` (the product's slug), `main: ".open-next/worker.js"`, `compatibility_date`, `compatibility_flags: ["nodejs_compat", "global_fetch_strictly_public"]`, `assets: { "directory": ".open-next/assets", "binding": "ASSETS" }`.
4. `pnpm-workspace.yaml`: `allowBuilds` for `esbuild` and `workerd`, and **`nodeLinker: hoisted`**, then `pnpm install` and the product's tests, since packages land in other folders. The adapter copies pnpm's links, and Windows refuses to make them ("EPERM: operation not permitted, symlink"). Plain folders need no links. Never ask the founder to turn on Developer Mode or to run as administrator.
5. Ignore `.open-next`, `.wrangler` and `.dev.vars*` in git.

**Each build,** in the web app's folder, only when `deploy.mjs check` names nothing the product needs under `buildSettings.missing` (the public settings are written into the app now; with this computer's own, the live app's sign-in and data would call this computer): `npx opennextjs-cloudflare build` with `NEXT_TELEMETRY_DISABLED=1` set. Without it, Next.js can stop with "EXDEV" while saving its own statistics file, when the Claude desktop app on Windows runs it.

**Each deploy:** `npx wrangler deploy --var APP_VERSION:<the commit's short id>`, so `/api/health` says which version is live (without it, it says "local"). A brand-new address can answer "not found" for about a minute: wait, then run the smoke check again before calling it a problem.

**Before the first deploy:**
- `npx wrangler deployments list --name <slug>`: "does not exist" means the name is free. If it exists and isn't this product, choose another name: a deploy would replace it.
- An account that never had a `workers.dev` name needs one. It covers the whole account and is hard to change: ask the founder for it, with a suggestion.

**Their own domain:** once it's on Cloudflare, add `"workers_dev": true, "routes": [{ "pattern": "<their domain>", "custom_domain": true }]` to `wrangler.jsonc` and deploy again: Cloudflare makes the DNS record and the certificate. Without `workers_dev`, the free address stops working and links already shared break. Not in its settings page: the next deploy would undo it.
