# 0008. Deployment target

Status: proposed. Confirmed in the first `/founder:spec`, implemented in `/founder:deploy`.

| Item | Choice |
|---|---|
| Demo hosting | Cloudflare Workers, free plan, through the OpenNext adapter (`@opennextjs/cloudflare`). Its free plan allows commercial use; Vercel's Hobby plan doesn't. Free limits: a 3 MB worker after compression, 10 ms of CPU per request, 100,000 requests a day |
| Web hosting (production) | Vercel Pro once it charges, or Cloudflare Workers Paid ($5 a month) if the demo runs well there |
| Region | (pick the one closest to most users, and use the same for Supabase) |
| Database | Supabase production project, same region |
| Domain | (the product domain from `discovery/03-brand/naming.md`, bought at `/founder:graduate`) |
| Email | Resend, on a verified domain |
| Errors and analytics | Sentry, PostHog |
| Payments | Stripe, or a merchant of record (decision D3) |
| Load target | (e.g. 50 concurrent users, p95 under 500ms) |
