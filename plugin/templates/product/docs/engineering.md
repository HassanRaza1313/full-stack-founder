# How this product is specced, designed and built

Read this before spec, design or build work. It's studio's layer on top of Matt Pocock's engineering skills and Impeccable.

## Spec

`/founder:spec` chains `grill-with-docs` → `to-spec` → your approval → `to-tickets`. Every spec includes:
- user stories with Given/When/Then
- the data model, with row-level security per role <!-- founder:db -->
- the data model (what is kept, and where) <!-- founder:!db -->
- server actions
- loading, empty, error and offline states
- analytics events
- budgets: LCP under 2.5 s, INP under 200 ms, CLS under 0.1, API p95 under 300 ms
- security notes
- WCAG 2.2 AA
- a feature flag `ff_<feature>`
- the success metric

The first spec also writes ADR-0008, the deployment target. A new local service goes into `product/services.json` in the same change.

Tickets get `complexity:low|medium|high`, `area:*` and `risk:*`. Track-2-only work (account deletion, legal pages, payments, production email) is labelled `launch-blocker`.

## Build: `/founder:build` (test-first, after Matt Pocock's method)

- **Implementer subagents:** the product's core logic goes to `architect` (Opus): domain rules, the data model and migrations, APIs and server actions, state, anything `complexity:high` or `risk:*`, and any ticket that failed twice. Work the spec and `DESIGN.md` already decide goes to `builder` (Sonnet): screens from the approved design, wiring, copy, config, tests for stated behaviour. Security and payment code never goes to a cheaper model. The architect writes this skeleton and every ticket's tests first; a builder ticket is done when its tests pass, unchanged.
- **Services:** start only what a ticket needs (`/founder:resume up <id>`).
- **Migrations:** `supabase/migrations/<ts>_<name>.sql`, with row-level security on every table, expand then contract, then `pnpm db:types`. Each new table goes into `supabase/tests/access.test.sql` (`owned_tables` or, rarely, `public_tables`), and the seed has rows for two demo users. <!-- founder:db -->
- **Deleting user data:** soft delete by default: an `archived_at` column, hidden in the app, and purged after 30 days (one scheduled job). Deleting an account is a real delete, at once (the privacy page promises it). <!-- founder:db -->
- **Security on every change:** check who may do what on every route, server action and API handler; no service keys in browser code or public env variables; parameterised queries only. A `git commit` or `git push` with something that looks like a key in it is stopped by the plugin's gitleaks check.
- **Feedback:** one way in, kept quiet. The form sits at the bottom of the help page (`components/feedback-form.tsx` → `/api/feedback` → the server-only `feedback` table), and the footer has a plain "Feedback" text link to `/help#feedback`. No floating buttons, pop-ups or surveys. Never give the table a public policy: `scripts/feedback.mjs` (plugin) reads it with the service role. <!-- founder:db -->
- **Review:** one PR per spec, reviewed by the user. CI must be green.
- **After merge:** run `/founder:verify` before a release or showcase. `/founder:pause` ends the session.

## Design: `/founder:design` (Impeccable)

- **Order:** tokens first (colour, type, spacing, radius, in `DESIGN.md` and `packages/shared/src/tokens.ts`), then components, then pages. A last pass for hover and focus states, motion, and a check at 390 px wide.
- **All design work goes through `/founder:design`**, never Impeccable on its own: the first look is picked once (a style family, then a live reference); later features extend `DESIGN.md`; `document` keeps it current.
- **Before shipping:** the design critique, then verify (accessibility and speed are checked there).
- **Simple first:** one main action per screen, at most 5 navigation items, details one click away, defaults over choices.
- **Motion:** CSS transitions in the product's screens, from `DESIGN.md`'s motion tokens. **Landing, marketing and portfolio pages:** expressive GSAP motion directed by MengTo's `build-awwwards-quality-sites`; 3D only when asked for.
- **Tokens** live in `packages/shared/src/tokens.ts`, and the Tailwind and shadcn theme follows them.
- **Brand assets** (wordmark, favicons, a 1024² app icon, OG template) go in `apps/web/public/` and the media folder's `Brand/`.
- **Always:** WCAG 2.2 AA contrast and focus, a reduced-motion fallback for every animation, and the spec's performance budgets.

## Studio state

- **Spec created:** the idea gets `status:specced` and `spec: #<n>`.
- **Build started:** the idea gets `status:building`.
- **Released:** `/founder:release` sets `shipped`.
