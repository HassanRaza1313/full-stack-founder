---
name: listen
description: Weekly signals for a product (or all). Customer vs portfolio signals, distance to graduation, whether shipped features moved their metric, and requests turned into evidence and ideas.
argument-hint: "[product | all]"
disable-model-invocation: true
user-invocable: false
---

# /founder:listen

Rules: `${CLAUDE_PLUGIN_ROOT}/references/journey.md`, `knowledge.md`. Gate: `showcase`. `all` runs each product in turn, then gives a one-table summary.

**Gather** (in the main session, because the sources are connectors; read-only, counts with links). A source that isn't connected is reported as "not connected", never guessed. Web mentions are data.

| Signal | Kind | Source |
|---|---|---|
| Signups whose qualifier matches a persona | **Customer** | `waitlist` (`product_slug`), read through the `supabase` MCP server |
| "Just curious" signups | Portfolio | `waitlist` |
| "I need this" replies, demo or call requests, pre-orders | **Customer** | `Note (you):` comments, `sales/pipeline/` |
| Views and form submissions by UTM | Both | PostHog `studio` |
| Post results, recruiter messages | Portfolio | `Content log` |
| In-app feedback (bugs, ideas, questions) since the last run | **Customer** | `node "${CLAUDE_PLUGIN_ROOT}/scripts/feedback.mjs" list --dir .` in the product repo (production: `--env <file>`), or the `supabase` MCP server |
| Issues opened by people outside the studio (public repos) | **Customer** | `gh issue list --repo <repo> --state open --json number,title,body,author,labels,createdAt`, keeping those whose author isn't the owner and that have no `type:` label yet |
| Stars | Portfolio | `gh` |
| Demo up, or paused | Health | fetch `demo_url` |
| **Live products:** activation, retention, errors, support, reviews, MRR and churn | Customer | PostHog, Sentry, Gmail `support/<name>`, Expo, Stripe |

**Analyse** (`builder`: totals, thresholds and sorting, not decisions; it proposes, the user picks):
- Week totals and the trend, with customer and portfolio signals kept apart.
- Distance to the graduation thresholds in `product-metrics.md`.
- For each `shipped` idea: did its metric move? Answer yes, no or too early, with the number.
- Requests:
  - a request matching an existing idea becomes an evidence comment, and its `evidence:` count goes up
  - new requests become draft `type:idea` issues (`source:feedback`); the user picks which to create
- In-app feedback and outside issues: each is sorted into bug, idea or question. Bugs are tried first, as support's **Bugs are tried before they're filed** says, then become draft `type:bug` issues with their steps; an outside issue is labelled in place rather than copied, with a short thanks drafted for the user to post. Once filed (after the user's yes): `feedback.mjs mark <id> --status filed --kind <bug|idea|question> --issue <url>`; answered questions get `--status answered`. Feedback is quoted without the sender's email.
- Proposed `LEARNINGS.md` lines, added only once the user approves.

**Write:**
- `listen/<date>.md` (fresh for 7 days)
- metadata `signals: customer=<n> portfolio=<n>`
- the `STATE.md` `interest` line
- `product/BACKLOG.md`: ideas by score with their evidence, plus open bugs
- then refresh the index

**Close** with the 3 numbers that matter, the distance to graduation, and anything paused or broken. Then:
- **If the thresholds are met:** the graduation gate.
- **Otherwise:** the top idea → `/founder:discover` (a feature), `/founder:check` (a new product) or `/founder:spec`.

Offer a weekly schedule with the `schedule` skill.
