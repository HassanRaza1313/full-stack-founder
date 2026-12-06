---
name: build
description: Build an approved spec with Matt Pocock's implement-spec (test-first, one ticket at a time unless the build is big, one PR) under the repo's studio rules. Starts only the services tickets need; ends with /founder:pause.
argument-hint: "[spec#<n>] | <idea>"
disable-model-invocation: true
---

# /founder:build

Stage 3 of 3: **Check → Prove → Build**. Rules: `${CLAUDE_PLUGIN_ROOT}/references/journey.md`. Gate: `build --product .`.

**Who thinks, who types.** Opus (this chat and `architect`) does the thinking: the plan, the product's core logic, the data model, APIs, state, anything risky, and the review. Sonnet (`builder`) does what the spec and design already decide. This chat orchestrates: it starts each agent with its brief's path and the task and reads the short reports; it never reads the briefs, implement-spec or the code itself. Briefs: `${CLAUDE_PLUGIN_ROOT}/skills/build/briefs/`.

1. **Target:** an `approved` spec, by default the newest one. Check its status from the first lines of its file (`status:` in the header); never read the spec or tickets in full here: the skeleton does.
   - **Not in a product repo yet** (an idea, or a folder with no knowledge folder): run playbook `idea-to-launch` from step 4 in this chat, working in the product's folder once it exists, and stop at its **Stop:** points.
   - **No approved spec:** write one first (`skills/spec/SKILL.md`), then come back.
   - **No `DESIGN.md` yet** and the spec has screens: say so in one line and offer "**design it**" first; building without it is the founder's call.
2. **The verdict, in one line, never a question.** From the idea's `verdict.md` header. Green: say nothing. Yellow, red or none: "The verdict was 🟡 on <date> (<call>); building anyway, as you asked." Not recorded yet: record it as their call (`decisions/<date>-your-call.md`). Then carry on: the verdict is advice, not a gate.
3. **Build, in this order** (the briefs carry implement-spec's test-first method; don't pass that skill to agents):
   1. **The branch:** a build branch. Note its first commit (`git rev-parse HEAD`): the review diffs from there. Don't read the spec here: the skeleton does.
   2. **The skeleton:** `architect` with `skeleton.md`. It makes the context pack too.
   3. **The tickets:** one fresh agent per packet in `.artifacts/build/tickets/`, with `ticket.md` and its packet; the packet's `agent:` line says which agent type. A "needs architect" reply goes to `architect` with the same packet.
      - **One at a time, in packet order:** agents in one folder share its ports, server and branch, and break each other's runs.
      - **In parallel only with 4+ packets sharing no files,** each in its own copy (`isolation: "worktree"`), then merged in packet order; a conflict goes to `architect`.
   4. **The review:** `architect` with `review.md` and the build's first commit. Its fixes go to the agent type it names, with `ticket.md` and the finding as the packet.
4. **Mark the idea** `status:building` (`gh issue edit`), then `node "${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs" set stage=building "engineering=<spec> built, <n> tests, review <counts>" "next=say: verify it" --commit "Build <spec>"`.
5. **Done check:** `node "${CLAUDE_PLUGIN_ROOT}/scripts/done.mjs" build --dir .`. Do whatever it lists, then run it again.
6. **Close** with the PR link for the user to review, then: say "**verify it**" to check it before anything goes public, or "**pause**" to stop for the day.
