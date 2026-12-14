---
name: deploy
description: "The first time a product goes online for real. It covers where it runs, the accounts and settings it needs, the production database, the address and monitoring. Then it checks that the app answers safely. Guided, one step at a time; the founder signs in and pastes every key."
argument-hint: "[product]"
disable-model-invocation: true
user-invocable: false
---

# /founder:deploy

Rules: `${CLAUDE_PLUGIN_ROOT}/references/journey.md` (especially **Speak plainly**). Gate: `graduate --product .`, asked just in time for each account this product uses. Run in the product repo. For a demo next to an early-access form, use showcase instead (Cloudflare Workers, free plan); this is the real thing, for paying customers. Later releases go through `skills/release/SKILL.md`.

**The founder signs in and pastes every key.** Never type, read back or print a password, key or token: settings are checked by name only (`deploy.mjs`), and each value goes from the provider's page straight into the host's settings page or a command the founder runs. Every step that creates an account, spends money or changes production waits for their yes.

1. **Ready?** `node "${CLAUDE_PLUGIN_ROOT}/scripts/checkpoint.mjs" deploy --dir .`: `full` (the first time online, never fully checked) → a full check first ("**verify it**"). The newest verify has 0 serious problems (P1); otherwise say so and offer "**verify it**". Then one call: `node "${CLAUDE_PLUGIN_ROOT}/scripts/deploy.mjs" check --dir .`. It says the host, the parts in use, which tools are signed in, whether the database is linked and which settings are missing in production.
2. **Where it runs**, one question with the recommendation from `docs/adr/0008-deployment-target.md` (custom stacks: from `docs/adr/0001-architecture.md`): for the web template, **Cloudflare Workers Paid** ($5 a month for the whole account, the same setup as the demo), or **Vercel Pro** ($20 a month per member) only if the product outgrows Workers (the ADR says why). Say the monthly cost of every part before the yes, with the free tier where there is one.
3. **Accounts, one at a time,** only for the parts in use (host, Supabase, Sentry, and Resend, Stripe, PostHog, Upstash where `parts:` lists them): what it's for, the exact page to open, what to click, and the one thing to bring back (a project name, never a key). Stripe goes live only on the founder's explicit yes, after their business details are in.
4. **The production database** (with Supabase): the founder creates the project in the region from ADR-0008 and runs `pnpm exec supabase login`; then, on their yes, `pnpm exec supabase link --project-ref <ref>` and `pnpm exec supabase db push` (forward-only migrations, no seed data). Turn on backups the plan includes and say what the plan keeps.
5. **Settings:** list the missing names from step 1 with where each value comes from; the founder adds each in the host's settings page (production only) or runs `vercel env add <NAME> production` / `npx wrangler secret put <NAME>` themselves. Run `deploy.mjs check` again until nothing is missing.
6. **The address:** the host's free address first. Then the product's own domain (from `discovery/03-brand/naming.md`, bought by the founder) or, until it has one, `<product>.<site.domain>`. On Cloudflare the domain's DNS must be on Cloudflare (free; show the exact screen), then add it as the worker's custom domain once they confirm. On Vercel, show the exact DNS records to add.
7. **Go live**, on their yes: `vercel deploy --prod` (or `npx wrangler deploy` after the OpenNext build). Then `node "${CLAUDE_PLUGIN_ROOT}/scripts/deploy.mjs" smoke --url <production address>`: it answers, health is fine, HTTPS and the security headers are there. A problem: roll back (Vercel's instant rollback, or the previous Workers version) and fix it before trying again.
8. **Watching it:** Sentry receives a test error; an uptime check on the address (a free one the founder sets up, with the exact steps); PostHog if it's in use.
9. **Write it down,** in one call: `docs/adr/0008-deployment-target.md` as `Status: accepted` with each choice; `docs/runbook.md` (how to deploy, roll back, restore the database, rotate a key: one page); `STATE.md`'s `links:` with the production address, then `node "${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs" set "deploy-ready=live <date>" "ship=live at <address> since <date>, <monthly cost>" "next=say: release it" --commit "First deploy" --add docs/adr/0008-deployment-target.md,docs/runbook.md`.
10. **Close:** the address, what it costs a month, and what's watching it. Next: "**release it**" for each new version, "**brand it**" if there's no brand kit yet, or "**pause**".
