---
name: build
description: Build an approved spec test-first, after Matt Pocock's method, through the build runner, which re-runs every proof itself (red tests first, green after, the full suites, review and re-review, CI) and runs independent tickets at once. Starts only the services tickets need; ends with /founder:pause.
argument-hint: "[spec#<n>] | <idea>"
disable-model-invocation: true
---

# /founder:build

Stage 3 of 3: **Check → Prove → Build**. Rules: `${CLAUDE_PLUGIN_ROOT}/references/journey.md`. Gate: `build --product .`.

**Who thinks, who types.** `architect` (Opus) decides: the core, the tests, the review. `builder` (Sonnet) does what's decided. This chat never reads the briefs or the code.

1. **Target:** an `approved` spec, by default the newest one. Check `status:` in its header only; the skeleton reads the rest.
   - **Not in a product repo yet** (an idea, or a folder with no knowledge folder): run playbook `idea-to-launch` from step 4 in this chat, working in the product's folder once it exists, and stop at its **Stop:** points.
   - **No approved spec:** write one first (`skills/spec/SKILL.md`), then come back.
   - **Stopped partway:** just carry on with step 3: the runner knows where it stopped.
   - **No `DESIGN.md` yet** and the spec has screens: say so in one line and offer "**design it**" first; building without it is the founder's call.
2. **The verdict, in one line, never a question.** From the idea's `verdict.md` header. Green: say nothing. Yellow, red or none: "The verdict was 🟡 on <date> (<call>); building anyway, as you asked." Not recorded yet: record it as their call (`decisions/<date>-your-call.md`). Then carry on: the verdict is advice, not a gate. Then: "About 30 minutes; it may hit a usage limit. If it stops, say **resume**."
3. **Build, through the runner:** `node "${CLAUDE_PLUGIN_ROOT}/scripts/build.mjs" next --dir . --spec <the spec's path>` (`--spec` the first time only; add `--no-push` if the founder said not to push). It replies with JSON. Then loop:
   - `run`: start each agent listed (all at once when `parallel` is true; otherwise in order), its type from `agent`, with its `brief` path and its `task` word for word. The runner checks their work itself. Then `next` again.
   - `commit`: send the last agent back to commit its changes, then `next`.
   - `needs-you`: ask the founder its `say`, with its `recommend`. On their answer, `next` again.
   - `done`: go on to step 4 with its pull request, CI result and test counts.
   It runs the skeleton, tickets, suites, review, up to two re-reviewed fix rounds, then the pull request and CI.
4. **Mark the idea** `status:building` (`gh issue edit`), then `node "${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs" set stage=building "engineering=<spec> built, <the runner's test counts>, review rounds <n>" "next=say: verify it" --commit "Build <spec>"`.
5. **Done check:** `node "${CLAUDE_PLUGIN_ROOT}/scripts/done.mjs" build --dir .`. Do whatever it lists, then run it again.
6. **Learn:** `node "${CLAUDE_PLUGIN_ROOT}/scripts/learn.mjs" --dir .`. Proposed rules (a kind of mistake seen twice): one line each, ask which to add. Each yes: `learn.mjs --accept <kind> --dir .`, then one `builder` makes it real (the lint rule, check or test it names).
7. **Close** with the PR link for the user to review, then: say "**verify it**" to check it before anything goes public, or "**pause**" to stop for the day.
