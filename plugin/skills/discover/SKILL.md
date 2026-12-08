---
name: discover
description: The review for a feature or change to an existing product (who it's for, the evidence, fit, metric impact, approach, risk) and a score. New product ideas go to /founder:check, then /founder:prove.
argument-hint: "<product>#<n>"
disable-model-invocation: true
user-invocable: false
---

# /founder:discover

Rules: `${CLAUDE_PLUGIN_ROOT}/references/journey.md`, `knowledge.md`. Gate: `ideas`. Resolve the target as `/founder:idea` does. Act on `Note (you):` comments newer than this flow's last comment, and say which.

A new product idea instead of a feature? Use `/founder:check`, then `/founder:prove`.

## Feature review: `<product>#<n>`

Writes `product/features/<date>-<slug>.md` (fresh for 90 days). Label `status:exploring`.

**Size it first** (one line to the founder, they can change it), so a small change doesn't pay for a big review:
- **Small** (wording, a tweak to a screen, a setting): no review. Straight to "spec it".
- **Medium** (a new feature for the same customers and price): steps 1 to 6 below, in one `analyst` (Opus: the review and the score are judgements) that reads only `product/plan.md`, the context in step 1 and the feedback; no web search. The technical review stays with `architect`.
- **Big** (new customers, a new price, a new market, or anything that changes the plan's **Who it's for** or **Why it wins**): a lighter Check first: 2 `researcher` agents (competitors and customers for this change) and one `analyst` writing the case against, then steps 1 to 6.
Whatever its size, a change that touches the plan's who, why, first version or price updates `product/plan.md` (with `updated:`) before the spec.

1. **Context**, only what's relevant: `product/plan.md`, the issue and notes, `.agents/product-marketing.md`, `product-metrics.md`, the `INDEX.md` rows for research, voice and listen, the roadmap, open specs.
2. **Product review:**
   - which persona, and how often they hit this
   - evidence, counted and linked ("none yet" is fine)
   - fit with the positioning
   - whether competitors have it (table stakes or a differentiator)
   - which metric moves, and by roughly how much
   - whether it belongs in a paid tier
   - the smallest version that tests the value
3. **Technical review** (`architect`, which reads the code):
   - the areas touched
   - 2–3 approaches and a pick
   - schema and row-level security changes
   - new services (→ `services.json`) and env vars
   - `risk:*` labels
   - complexity
   - what needs an ADR
4. **Score:** impact × confidence × ease, each 1–5, out of 125. Low evidence caps confidence at 2. Give a recommendation.
5. **Save and index.** On the issue, set the metadata `impact confidence ease score review evidence next updated`, and comment the summary.
6. **Gate:**
   - build now → `status:validated`, next `/founder:spec`
   - keep → `validated`, ranked in the backlog
   - park or reject, with a reason
