# {{NAME}}

Studio product (`{{SLUG}}`). Stage and next step: `product/STATE.md`.

## Commands

| Command | Does |
|---|---|
| `pnpm dev` | Run the web app |
| `pnpm check` / `check:fix` | Biome lint and format |
| `pnpm typecheck` · `test` · `build` | Run via Turborepo |
| `pnpm db:reset` | Re-run migrations and `supabase/seed.sql` | <!-- founder:db -->
| `pnpm db:types` | Regenerate the DB types after a migration | <!-- founder:db -->

## Code

- Reuse before writing.
- Make the smallest complete change, including the callers and tests it breaks. Nothing speculative; deleting beats adding.
- Fix bugs at the root, in shared code.
- Never cut validation at trust boundaries, data-loss handling, security or accessibility.
- New logic gets a test.
- A known shortcut gets a `shortcut: <limit>, <when to upgrade>` comment (verify lists them).
- Few comments. A comment that explains a workaround means the code should change; a decision goes in an ADR; an edge case goes in a test's name. One line saying why is fine.
- Run `/simplify` before a PR.

## Deploy-ready

The lint enforces the first two and two more (`.biome/*.grit`): outside calls only in adapters, settings only through `serverEnv()`, no `useEffect` in screens (a real side effect goes in `apps/web/lib/hooks/`), no type casts outside adapters. A new rule on old code: `node .biome/ratchet.mjs --init` (today's count may only go down).

- **Settings** come only from env, through `serverEnv()` in `packages/shared/src/env.ts`. Add every new variable there and to `.env.example`.
- **Outside services** are reached only through `apps/web/lib/adapters/`, one file each. Each works locally without keys.
- **Schema** changes only through `supabase/migrations/`. Row-level security on every table. Expand, then contract. <!-- founder:db -->
- **Seed data** is realistic, with a demo account and no real personal data. <!-- founder:db -->
- **Payments:** Stripe test mode locally. <!-- founder:payments -->

## Sessions and knowledge

- **The product's words** are in `GLOSSARY.md`: use them in code, screens and copy, never the ones under `_Avoid_`. If the user calls one thing by two names, ask which one it is, then add it.
- Local services are listed in `product/services.json`; keep it in step with the code.
  - Start one only when a task needs it: `/founder:resume up <id>`.
  - When the user stops or pauses: `/founder:pause`.
- Results live under `product/`, as dated files with a summary header. Check `product/INDEX.md` before researching again.
- Anything that names a person goes in the media folder, never this repo.
- Before spec, design or build work, read `docs/engineering.md`. It covers spec contents, ticket routing (`builder` or `architect`), one PR per spec, and design rules. Design work goes through `/founder:design`, not Impeccable on its own.
