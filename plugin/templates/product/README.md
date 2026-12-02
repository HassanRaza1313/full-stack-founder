# {{NAME}}

> One-line description, written by `/founder:showcase`.

## Run it locally

Requirements: Node 22+, pnpm, Docker Desktop. <!-- founder:db -->
Requirements: Node 22+, pnpm. <!-- founder:!db -->

```bash
pnpm install
cp .env.example .env.local   # then paste the keys printed by the next command # founder:db
cp .env.example .env.local # founder:!db
pnpm db:start                # local Supabase (Docker must be running) # founder:db
pnpm dev                     # http://localhost:3000
pnpm db:stop                 # when you're done (data is kept) # founder:db
```

Sign in with the demo account listed in `supabase/seed.sql`. <!-- founder:db,auth -->

## Structure

| Path | Contents |
|---|---|
| `apps/web` | Next.js app |
| `packages/shared` | Environment schema, shared types and design tokens |
| `supabase` | Migrations and seed data | <!-- founder:db -->
| `docs/adr` | Architecture decisions |
| `product` | Research, plans, audits, showcase and marketing text |

Copyright © {{YEAR}} {{OWNER_NAME}}. All rights reserved.
