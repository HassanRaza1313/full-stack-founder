# Security: the standard every product is held to

"Production-ready" means a named standard, not an agent's judgement: **OWASP ASVS Level 1** (the Application Security Verification Standard's baseline, for any app on the internet), checked in four places, each by the cheapest thing that can check it.

| When | What checks it | Catches |
|---|---|---|
| Spec | `architect` writes `docs/threat-model.md` | what's worth protecting, who might abuse it, the guard for each |
| Every change | the builder's security rules (`docs/engineering.md`), gitleaks on every commit, the who-sees-what database test | leaked keys, missing permission checks, rows one user can read of another's |
| Verify, by script | Semgrep (OWASP Top 10), the dependency audit, **OWASP ZAP baseline** on the running app, **Supabase's security advisors** on the database | known-bad code patterns, vulnerable packages, missing headers and cookie flags, tables without row-level security |
| Verify, by judgement | `architect` with Cloudflare's `security-audit` and `/security-review`, against the threat model and the checklist below | broken business logic: who can do what, on every route |

## The threat model (`docs/threat-model.md`, one page)

```markdown
# Threat model · <product> · <date>
## Worth protecting
- <data or action>: why it matters (money, private data, someone else's account)
## Who might abuse it, and how
| Who | How | Guard | Checked by |
|---|---|---|---|
| a signed-out visitor | reads another user's rows through the API | row-level security on every table | access.test.sql |
## ASVS Level 1 items that apply
The numbers of the checklist items below that this product needs, and any it doesn't (with why).
```

## The checklist (ASVS Level 1, in plain words)

**Sign-in and sessions** (only with accounts)
1. Passwords: at least 8 characters, checked against known-breached passwords, no rules that force odd characters; or no passwords at all (magic links, a provider).
2. Sign-in, sign-up and password reset are rate-limited and say the same thing whether or not the account exists.
3. Session cookies are `HttpOnly`, `Secure`, `SameSite=Lax` or stricter; sessions end on sign-out and expire when idle.
4. A new session on sign-in; a changed password or email ends the other sessions.
5. Use the provider's sign-in (Supabase Auth or similar); never write your own.

**Who can do what**
6. Every route, server action and API checks who's signed in and whether they're allowed, on the server, every time.
7. Row-level security on every table; the who-sees-what test covers every table.
8. Ids in addresses and requests are never trusted on their own: the server checks the row belongs to the user.
9. Admin and internal pages are behind a role check, not a hidden link.

**Input and output**
10. Every input is checked on the server against a schema (type, length, format); the browser's check is only for comfort.
11. Database queries are parameterised; no string-built SQL or shell commands.
12. Output is escaped by the framework; `dangerouslySetInnerHTML` or its like only on sanitised content.
13. Uploads: type and size limited, stored outside the app, served with the right content type.
14. Redirects go only to the product's own pages.

**Secrets and data**
15. No secret keys in browser code or in git; server-only keys are read only on the server.
16. Personal data is only what the product needs; it's listed in the privacy page; it can be deleted on request.
17. HTTPS everywhere; HSTS on the production domain.

**Headers and the browser** (ZAP checks these)
18. A Content-Security-Policy; `X-Content-Type-Options: nosniff`; framing refused unless needed; a sensible `Referrer-Policy`.
19. CORS allows only the product's own origins.

**Errors, logs and limits**
20. Error pages and API errors show no stack traces, queries or keys.
21. Sign-ins, permission refusals and admin actions are logged, without passwords or tokens in the log.
22. Anything that costs money or sends messages (email, AI calls, uploads) is rate-limited per user.

**Dependencies**
23. No known high or critical vulnerability in the packages (the dependency audit), and the lockfile is committed.

## Severity
- **P1** (blocks release): anyone can read or change what isn't theirs, a secret is exposed, sign-in can be bypassed, or a high ZAP alert.
- **P2:** a checklist item missing with no known way to abuse it yet; a medium ZAP alert.
- **P3:** hardening (a header, a log line).

ZAP and the advisors only see the app as it runs locally: they say nothing about the hosting's own settings, and the security summary says so.
