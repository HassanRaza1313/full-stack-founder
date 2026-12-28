---
name: showcase
description: Turn a built product into a portfolio piece. Case study with early-access form, videos, carousel, posts, public repo, optional free demo. You approve and post everything.
argument-hint: "[product] | <product> demo on|off"
disable-model-invocation: true
user-invocable: false
---

# /founder:showcase

Rules: `${CLAUDE_PLUGIN_ROOT}/references/journey.md`. Gate: `showcase`. Find the knowledge folder with `node "${CLAUDE_PLUGIN_ROOT}/scripts/where.mjs"`. The case study is published through the portfolio site, at the folder in `site.repo`. If it's missing, run `/founder:setup showcase`.

**Launch prep alone** ("launch prep", "get it ready for search", or market's launch): only step 6's launch prep, on the product as it is, with no Ready check; then say what it made and what's left for going public. "Help people find my site" isn't this: it's `market search`.

## Showcase

1. **Ready:** a `/founder:verify` from the last 7 days with no P1 bugs, and the MVP milestone done apart from `launch-blocker` tickets.
2. **Case study:** `/founder:market case-study`, then publish it as `content/<slug>.mdx` in `site.repo`, at `<site.url>/<slug>` (or `https://<site.domain>/<slug>` when only a domain is set), with the video and the form block.
3. **Early-access form:**
   - email
   - a qualifier, "Which describes you best?", with the 3 personas plus "Just curious"
   - an optional "use for?"
   - consent and a privacy notice
   - Turnstile

   It writes to the shared `waitlist` table, with `product_slug` and the UTM fields. No automated emails before graduation.
4. **Media:** `/founder:market video demo`, `video vertical`, `video brag` and `carousel showcase`, plus screenshots at 1440×900 and 390×844. Everything goes in `<media>/<Name>/Marketing/<date>-showcase/`.
5. **Posts:** `/founder:market post showcase` (an announcement, a build story, a lessons post) → `showcase/posts.md`.
6. **Go public:** first **launch prep** (it makes the changes; it isn't a report), one `builder` with Corey Haines's `seo-audit` and `ai-seo` (each by its path from `node "${CLAUDE_PLUGIN_ROOT}/scripts/skill.mjs" <name>`): `site.ts`'s description from the plan's promise, page titles, the sitemap and robots (AI search may read the site too), one page that says plainly what it is, who it's for and what it costs, and a social preview image (`apps/web/app/opengraph-image.png`, 1200×630, from the brand). A phone app heading to the App Store or Google Play (the architecture's **Phones** row): the same agent also follows `aso` for the store listing (`product/showcase/store-listing.md`). Then a README with a demo GIF, and `gitleaks` clean across the whole history. **Gate:** then run `gh repo edit --visibility public --accept-visibility-change-consequences`.
7. **Track:**
   - `status:showcased`
   - metadata `site:` and `next: say: how are users reacting to <name>?`
   - a comment with all the links
   - Content log rows
8. **Close** with a posting schedule. Then offer: say **find prospects from the reactions**.

## `demo on | off`

**on:** for products on the template's stack (a `supabase` service). For others, host the demo where the engineering rules say; if no free host fits (a GPU, a big Docker stack), say so plainly and offer a recorded demo instead.
1. Check that live demos are below `demos.maxLive`. Otherwise, ask which one comes down.
2. **The host: Cloudflare Workers, free plan.** Its terms allow commercial use; Vercel's free Hobby plan doesn't, and a demo next to an early-access form is commercial. Build with the OpenNext adapter (`${CLAUDE_PLUGIN_ROOT}/references/cloudflare.md`) and read the compressed size Wrangler reports (`wrangler deploy --dry-run`):
   - **Under 3 MB:** **(the user)** signs in to Cloudflare (`wrangler login`; point to the exact screen), then deploy after their yes.
   - **Over 3 MB, or pages hit error 1102** (over the free 10 ms of CPU): say so plainly and offer, best first: a static export if the demo can be static (free on Workers' static assets), a recorded demo, or Workers Paid at $5 a month, only with their yes.
3. **The database:** its own Supabase project if a slot is free, otherwise a schema in `studio`.
4. Seed it, create a demo account (no sign-up), and set up a nightly `pg_cron` reset.
5. **Address:** with `site.domain` set (on Cloudflare), add `<slug>.<site.domain>` as the worker's custom domain, once the user confirms. Without one, use the free `<worker>.<account>.workers.dev` address.
6. Set `demo: live` and `demo_url:`. Free Supabase projects pause after about a week without use; `/founder:listen` checks for that.

**off:** remove the custom address if there is one, pause the database (deleting it needs its own confirmation), and set `demo: none`.
