# 0008. Deployment target

Status: proposed. Confirmed in the first `/founder:spec`, implemented in `/founder:deploy`.

| Item | Choice |
|---|---|
| Demo hosting | Cloudflare Workers, free plan, through the OpenNext adapter (`@opennextjs/cloudflare`). Its free plan allows commercial use; Vercel's Hobby plan doesn't. Free limits: a 3 MB worker after compression, 10 ms of CPU per request, 100,000 requests a day |
| Web hosting (production) | Cloudflare Workers Paid ($5 a month for the whole account, not per product), the same setup as the demo. Vercel Pro ($20 a month per member) only if the product outgrows Workers: server work over the CPU limit per request, or a Next.js feature the adapter doesn't support. The template is Next.js on both, so moving is a deploy change, not a rewrite |
| Region | (pick the one closest to most users, and use the same for Supabase) | <!-- founder:db -->
| Region | (pick the one closest to most users) | <!-- founder:!db -->
| Database | Supabase production project, same region | <!-- founder:db -->
| Domain | Demo: `<product>.<site.domain>`. Production: the product domain from `discovery/03-brand/naming.md`, bought when it becomes a real product (say **make it a real product**), its DNS on Cloudflare |
| Email | Resend, on a verified domain | <!-- founder:email -->
| Errors and analytics | Sentry, PostHog | <!-- founder:analytics -->
| Errors | Sentry | <!-- founder:!analytics -->
| Payments | Stripe, or a merchant of record (decision D3) | <!-- founder:payments -->
| Load target | (e.g. 50 concurrent users, p95 under 500ms) |
