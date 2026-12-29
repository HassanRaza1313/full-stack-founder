---
name: spec
description: Validated feature or MVP → approved spec and routed tickets, via Matt Pocock's grill-with-docs, to-spec and to-tickets, under studio's spec rules. Can stop at "specced".
argument-hint: "[<product>#<n> | mvp]"
disable-model-invocation: true
user-invocable: false
---

# /founder:spec

Rules: `${CLAUDE_PLUGIN_ROOT}/references/journey.md` and the engineering rules (the repo's `docs/engineering.md`, or `engineering.md` in the knowledge folder). Gate: `build`. Run in the product repo. Find the knowledge folder with `node "${CLAUDE_PLUGIN_ROOT}/scripts/where.mjs"`.

Load each of Pocock's skills by reading it: `node "${CLAUDE_PLUGIN_ROOT}/scripts/skill.mjs" <name>` prints its path. Then follow that file.

0. **Small change?** If it's one screen and one flow, with no sign-in, payments, deletion or change to saved data (a fix to how saved data is read or written counts), say so in one line and offer the short way: "This is small, so I'll skip the interview: one story, one ticket." On yes, write the spec the way `to-spec` does (same place, same headings) with one user story, the screen, and what done looks like, show it in 3 lines, and on their yes label it `approved`, add `path: short` to its front matter, and go to step 7: no grilling, no threat model, one ticket. The code still comes from `/founder:build`, never the chat. "Not sure" or anything bigger: the full steps below.
1. **Target:** `#<n>`, or `mvp` (the "Now" section of the roadmap), or else the top `validated` idea. If it isn't validated, recommend "**is it worth adding?**" (discover, a feature) or "**prove it**" (a new product); the user can override. For `mvp`, start from `product/plan.md`'s **The first version** and **Risks**.
2. **Context:** the issue and notes, `product/plan.md`, the idea's brief (`brief.md`), how it's built (`discovery/04-product/architecture.md`: the spec stays inside that setup, and a feature that needs a new part says so and updates it), and its `features/` review. Feed the brief into the grilling, so it asks only what's still open. The Pocock skills read the glossary and ADRs themselves.
3. Follow `grill-with-docs`, then `to-spec`. Ask its questions together: at most 8 in one message, numbered, each with your recommendation, and close with the one question: "Say **yes** to take them all, or tell me which to change." **When a question is about how something looks or feels** (where a control goes, in place or in a panel, one page or steps), don't ask it in words: offer "**want to see 2 quick versions?**" (about 4 minutes): one `builder` with `${CLAUDE_PLUGIN_ROOT}/skills/design/briefs/preview.md`, task "layout: <the question>, versions: <each, in a few words>"; show its shots; their pick is the answer, and the previews are thrown away. The spec also carries, from Addy Osmani's spec-driven method:
   - **Boundaries:** what agents must never touch (other products' data, the payment provider's settings, production, the migrations already shipped) and what needs the founder's yes.
   - **Performance budgets:** page weight, time to first screen on a phone, API response times, from the plan's numbers or sensible defaults (`references/architecture.md`).
4. **Gate:** the user approves the spec, which adds the `approved` label. This is the one yes: choices the grilling settled with a recommendation go into the spec, marked as such, with no "should I write the spec with these?" first. When that yes also starts the build, say its time in the same question, from `build.mjs first-run`'s `say` ("about 30 minutes; you've used 12% of your 5-hour limit"; a large app takes longer).
5. **The threat model,** before the tickets: one `architect` reads the spec, `product/plan.md`, the architecture and `${CLAUDE_PLUGIN_ROOT}/references/security.md`, and writes `docs/threat-model.md` (one page): what's worth protecting, who might abuse it and how, the guard for each, and which ASVS Level 1 items apply. The skeleton builds the guards; verify checks them.
6. Follow `to-tickets`, with each ticket **a thin vertical slice**: it works from screen to data on its own and can be checked on the running app, rather than "all the database work" in one ticket and "all the screens" in another. **As few tickets as the work needs:** each one costs an agent and a round of checks. A feature on one screen with one main flow is one ticket; split only where a slice can be checked on its own and is worth checking on its own (about a day of a person's work).
7. **Close:**
   - On the idea: `status:specced`, `spec: #<n>`, `next: say: build <name>`.
   - Commit and push the docs, then the **done check:** `node "${CLAUDE_PLUGIN_ROOT}/scripts/done.mjs" spec --dir . --spec <the spec's path>`. Do what it lists; rerun.
   - Report the ticket counts by complexity, and what needs the user.
   - Next: `/founder:build`, or stop here (it stays specced).
