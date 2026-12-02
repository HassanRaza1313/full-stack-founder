# 0001. Stack

Status: accepted (studio default)

- **Repo:** pnpm + Turborepo, with `apps/web`, `packages/shared`, and `apps/mobile` added once mobile is validated.
- **Web:** Next.js App Router + Tailwind + shadcn/ui.
- **Mobile:** Expo + NativeWind.
- **Backend:** Supabase (Postgres, Auth, Storage, Edge Functions). <!-- founder:db,auth -->
- **Backend:** Supabase (Postgres, Storage, Edge Functions). <!-- founder:db,!auth -->
- **Backend:** none yet: the app runs in the browser and on Next.js routes; add Supabase when it needs to keep data. <!-- founder:!db -->
- **Tests:** Vitest for units, Playwright end to end, Maestro on mobile.
- **Lint and format:** Biome.

**Why:** one TypeScript codebase that one person can run, which Claude writes well, and which is free until production.
