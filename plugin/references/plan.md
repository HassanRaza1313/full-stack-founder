# The product plan

One file says what is being built: `<workspace>/ideas/<slug>/plan.md`, and `product/plan.md` once the product has a repo. Prove writes it last, from everything it learned; the founder approves it. **Every later step reads this and the brief, nothing else from discovery**: architecture, spec, design, brand, marketing and sales. It replaces reading the strategy, first-version, money, scorecard, board and version-2 files one by one.

The founder's own idea is an input, not the answer: the plan is the strongest version the evidence supports, with every change from their idea said plainly.

```markdown
---
topic: plan
version: yours            # yours | version 2 | mixed
light: green              # the verdict's light when written
approved: 2026-12-06      # empty until the founder says yes
updated: 2026-12-06
---

# <Name>: the plan

## Who it's for
The one customer group first, in a sentence; how they solve it today and why that hurts. Linked.

## The problem and the promise
The problem in their words; what the product promises; why now.

## Why it wins
The selling point and the difference from what people use today, one line each, linked to the competitor research.

## The first version
- **In:** the few things it does, each one line.
- **Out, for now:** what was cut and why.
- **How we'll know it works:** the one or two numbers that matter, with targets.

## Price and the money
The price and why; what a customer brings in after costs; customers needed to break even; the money check's result. Linked to the finance files.

## Risks
Up to five, most serious first, each with how the first version tests it or guards against it.

## Still untested
What no conversation or source has confirmed yet, so nobody treats it as fact.

## Changed from your idea
One line per change, with the evidence that drove it. "Nothing" if the founder's idea held up as it was.
```

## Rules
- **Two pages at most** (about 900 words). Plain words, as `verdict.md`'s rules say. Every claim links to the file behind it, or says it's a guess.
- **One plan.** With two versions tested, it's the one the founder picked; the other stays in `01-discovery/version-2.md`.
- **Approval:** `approved:` stays empty until the founder says yes. `node "${CLAUDE_PLUGIN_ROOT}/scripts/done.mjs" plan --dir <folder>` checks the headings, the length and the approval.
- **Kept current:** a feature review that changes who it's for, the price or the first version updates the plan (with `updated:`) before the spec is written.
