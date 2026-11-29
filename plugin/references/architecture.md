# Architecture patterns

For the `architect` choosing a product's setup (`skills/architecture`). Start from the needs, pick the simplest proven part that meets each one, and name the need beside every part. Proven, widely documented parts beat novel ones: they're easier to run, to hire for and for Claude to write well. Prices change: check the provider's own pricing page and give the date.

## The studio default (`stack: template`)

Next.js on Cloudflare Workers, Supabase (Postgres, sign-in, storage, live updates), Upstash Redis for rate limits, Stripe, Resend, Sentry, PostHog. It covers most products with accounts, records, files, payments and moderate live updates. Keep it unless a need below rules it out.

## Needs and the parts that meet them

| Need | First choice | When it outgrows that |
|---|---|---|
| Accounts and records | Postgres (Supabase) with row-level security | Read replicas, then splitting the busiest tables out |
| Files and photos | Supabase Storage or Cloudflare R2 | A CDN in front; image resizing at the edge |
| Video or audio streaming | A managed video service (Mux, Cloudflare Stream) | Your own transcoding pipeline only with a team to run it |
| Live updates (chat, prices, presence) | Supabase Realtime | A dedicated WebSocket service (Node, Go or Elixir) or a managed one (Ably, Pusher) |
| Many users editing together | A CRDT library (Yjs) over WebSockets | A sync service built for it (Liveblocks, PartyKit) |
| Background work and schedules | Postgres queues (Supabase Queues, pg_cron) | A job runner (BullMQ on Redis, Celery, Temporal for long workflows) |
| High-volume event streams | A managed stream (Kafka-compatible: Redpanda or Confluent; or NATS) | Partitioning and consumer groups sized from measured throughput |
| Caching | Upstash Redis | A dedicated Redis with eviction rules per key type |
| Search over documents, AI retrieval | pgvector in the same Postgres | A dedicated vector database (Qdrant, Weaviate) past millions of vectors or strict latency |
| Heavy computing or AI models | A Python service (FastAPI) in a container, next to the web app | GPU hosting or a model API; batch jobs on a queue |
| Phones | Expo (React Native), sharing types with the web app | Native modules only where Expo can't reach |
| Offline first | Local storage with a sync engine (PowerSync, ElectricSQL) | Conflict rules designed per data type |
| Sensitive or regulated data | One region, encryption at rest, an audit log, least-privilege keys | A compliance review (HIPAA, PCI, SOC 2) before real data |

## Rules

- **One need, one part.** Two parts for the same job only with a measured reason.
- **Test version first, production plan alongside.** Every part has a free or local test version (Docker on this computer, free plans) and a named production version with a monthly estimate. The code talks to each part through one adapter, so swapping the test version for production changes settings, not features.
- **Write the scale down.** Numbers from the founder's answers ("2,000 at once in a year") go in `architecture.md`; verify load-tests against them.
- **Custom stacks keep the studio's habits:** tests first, one reviewed change at a time, CI, the secret check, `services.json` commands for verify, and a `docs/engineering.md` for that stack.
- **Say the cost of complexity** in plain words: "this adds a second service to keep running, about $25 a month and an hour a month of upkeep".
