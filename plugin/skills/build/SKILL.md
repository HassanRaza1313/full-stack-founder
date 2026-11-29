---
name: build
description: Build an approved spec with Matt Pocock's implement-spec (parallel, test-first, one PR) under the repo's studio rules. Starts only the services tickets need; ends with /founder:pause.
argument-hint: "[spec#<n>] | <idea>"
disable-model-invocation: true
---

# /founder:build

Stage 3 of 3: **Check → Prove → Build**. Rules: `${CLAUDE_PLUGIN_ROOT}/references/journey.md` and the engineering rules (the repo's `docs/engineering.md`, or `engineering.md` in the knowledge folder). Gate: `build --product .`.

**Who thinks, who types.** Opus (this chat, and `architect`) does the thinking: the plan, the product's core logic, the data model, APIs, state, anything risky, and the review. Sonnet (`builder`) does what the spec and design already decide: screens from the approved design, wiring, copy, config, and tests for behaviour the spec states. The whole build stage happens in this one chat. It stays short because it only orchestrates: agents do the reading, designing and building in their own fresh contexts and report back in at most 10 lines, and scripts do the chores.

1. **Target:** an `approved` spec, by default the newest one.
   - **Not in a product repo yet** (an idea, or a folder with no knowledge folder): run playbook `idea-to-launch` from step 4 (how it's built, name and repo, spec, design, build, verify) in this chat, working in the product's folder once it exists, and stop at its **Stop:** points.
   - **No approved spec:** write one first (`skills/spec/SKILL.md`), then come back here.
   - **No `DESIGN.md` yet** and the spec has screens: say so in one line and offer "**design it**" first; building without it is the founder's call.
2. **The verdict, in one line, never a question.** Read the idea's `verdict.md` header. Green: say nothing. Yellow, red or none: "The verdict was 🟡 on <date> (<call>); building anyway, as you asked." If it isn't recorded yet, record it as their call (`decisions/<date>-your-call.md`, with what was skipped). Then carry on: the verdict is advice, not a gate.
3. **Load implement-spec.** Load it with `node "${CLAUDE_PLUGIN_ROOT}/scripts/skill.mjs" implement-spec`. Follow that file, with the routing, migration, security and service rules in `docs/engineering.md`. UI tickets follow the design order there (tokens, components, pages, polish). This chat orchestrates: it hands out tickets and reads the agents' reports, and does no ticket work itself.
   - **The context pack, once:** `node "${CLAUDE_PLUGIN_ROOT}/scripts/context-pack.mjs" --dir . --files <every file the spec touches, comma-separated>` writes `.artifacts/build/context.md`. Every agent below reads it instead of exploring the repo.
   - **The skeleton first** (one `architect`, Opus): the product's core, which everything else builds on: the data model and migrations, the types, the API and server-action signatures, the domain rules, and **the tests for every other ticket, written first and failing**. It also fits the template to what `architecture.md` chose: a part the product doesn't use (the database, sign-in, payments, email, the feedback table and route) is removed, with its lines in `apps/web/lib/site.ts`'s processors and on the help, privacy and terms pages, so no page describes something the app doesn't have. It writes a one-page packet per remaining ticket to `.artifacts/build/tickets/<n>.md` (what to do, files, the interfaces to use, its tests, its part of `DESIGN.md`) and stops.
   - **Then the decided tickets** in parallel, one fresh agent each, given only its packet and the context pack. A ticket the skeleton left decided (fixed interfaces, tests written, no open question, no risky area) goes to `builder` (Sonnet), whose job is to make its tests pass; anything else stays with `architect`. A builder that needs to change an interface hands the ticket back.
   - **Review** (`architect`, a fresh agent): the diff against the packets and the spec, not the agents' histories. Its fixes go back to the agent type that wrote the code.
   - Before the pull request, `node "${CLAUDE_PLUGIN_ROOT}/scripts/env.mjs" text --dir .` must find no garbled characters (the after-edit hook catches most as they happen).
4. **Mark the idea** `status:building` (`gh issue edit`), then one call for the state and the commit: `node "${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs" set stage=building "next=say: verify it" --commit "Build <spec>"`.
5. **Close** with the PR link for the user to review, then: say "**verify it**" to check it before anything goes public, or "**pause**" to stop for the day.
