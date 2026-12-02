# 0007. Background jobs and rate limits

Status: accepted (studio default)

- **Scheduled and background work:** Supabase `pg_cron` calling Edge Functions. No separate queue service until there's a measured need. <!-- founder:db -->
- **Scheduled and background work:** none yet; add it with the first need (Vercel Cron, or Supabase `pg_cron` once there's a database). <!-- founder:!db -->
- **Rate limits:** go through `apps/web/lib/adapters/ratelimit.ts`, which uses memory locally and Upstash Redis in production (serverless instances don't share memory). <!-- founder:ratelimit -->
- **Rate limits:** none yet; add `apps/web/lib/adapters/ratelimit.ts` (memory locally, a shared store in production) with the first public form or API. <!-- founder:!ratelimit -->
