---
name: build
description: Build an approved spec with Matt Pocock's implement-spec (parallel, test-first, one PR) under the repo's studio rules. Starts only the services tickets need; ends with /founder:pause.
argument-hint: "[spec#<n>] | <idea>"
disable-model-invocation: true
---

# /founder:build

Stage 3 of 3: **Check → Prove → Build**. Rules: `${CLAUDE_PLUGIN_ROOT}/references/journey.md` and the engineering rules (the repo's `docs/engineering.md`, or `engineering.md` in the knowledge folder). Gate: `build --product .`.

1. **Target:** an `approved` spec, by default the newest one.
   - **Not in a product repo yet** (an idea, or a folder with no knowledge folder): run playbook `idea-to-launch` from step 4 (name and repo, spec, design, build, verify), as `/founder:ceo` does, and stop at its **Stop:** points.
   - **No approved spec:** write one first (`skills/spec/SKILL.md`), then come back here.
2. **The verdict, in one line, never a question.** Read the idea's `verdict.md` header. Green: say nothing. Yellow, red or none: "The verdict was 🟡 on <date> (<call>); building anyway, as you asked." If it isn't recorded yet, record it as their call (`decisions/<date>-your-call.md`, with what was skipped). Then carry on: the verdict is advice, not a gate.
3. **Load implement-spec.** Load it with `node "${CLAUDE_PLUGIN_ROOT}/scripts/skill.mjs" implement-spec`. Follow that file, with the routing, migration, security and service rules in `docs/engineering.md`. UI tickets follow the design order there (tokens, components, pages, polish). Before the pull request, `node "${CLAUDE_PLUGIN_ROOT}/scripts/env.mjs" text --dir .` must find no garbled characters; fix any with the Edit tool.
4. **Mark the idea** `status:building`, and in the knowledge folder's `STATE.md` set `stage: building` and `next: say: verify it`. Commit that with the build.
5. **Close** with the PR link for the user to review, then: say "**verify it**" to check it before anything goes public, or "**pause**" to stop for the day.
