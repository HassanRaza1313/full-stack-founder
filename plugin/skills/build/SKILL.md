---
name: build
description: "Build an approved spec test-first, after Matt Pocock's method, through the build runner. The runner re-runs every proof itself: red tests first, green after, the full suites, review and re-review, CI. It runs independent tickets at once. Starts only the services tickets need; ends with /founder:pause."
argument-hint: "[spec#<n>] | <idea>"
disable-model-invocation: true
---

# /founder:build

Stage 3 of 3: **Check → Prove → Build**. Rules: `${CLAUDE_PLUGIN_ROOT}/references/journey.md`. Gate: `build --product .`.

**Who:** `architect` (Opus) decides the core, tests and review; `builder` (Sonnet) does what's decided. This chat never reads the briefs or the code.

1. **Target:** an `approved` spec, by default the newest one. Check only its header's `status:`.
   - **Not in a product repo yet** (an idea, or a folder with no knowledge folder): run playbook `idea-to-launch` from step 4 in this chat, working in the product's folder once it exists, and stop at its **Stop:** points.
   - **No approved spec:** write one first (`skills/spec/SKILL.md`), then come back.
   - **Stopped partway:** show `first-run`'s `say` (step 2); step 3 resumes it.
   - **No `DESIGN.md` yet** and the spec has screens: say so in one line and offer "**design it**" first; building without it is the founder's call.
2. **The verdict, in one line, never a question.** From the idea's `verdict.md` header. Green: say nothing. Yellow, red or none: "The verdict was 🟡 on <date> (<call>); building anyway, as you asked." Not recorded yet: record it as their call (`decisions/<date>-your-call.md`). Then carry on: the verdict is advice, not a gate. Then `build.mjs" first-run --dir .`: show its `say`; `first` → wait for **go**.
3. **Build, through the runner,** in the background: `node "${CLAUDE_PLUGIN_ROOT}/scripts/build.mjs" run --dir . --spec <the spec's path>` (`--spec` the first time only; `--no-push` if the founder said not to push). It starts the agents, re-runs every proof and replies once, in JSON:
   - `needs-you`: ask the founder its `say`, with its `recommend`. Then `run` again ("keep it on this computer": with `--no-push`).
   - `commit`: the last agent commits its changes, then `run` again.
   - `done`: step 4, with `whatsNew`, `tryIt`, `undo`, `report` and the technical detail.
   No `claude` CLI: loop `build.mjs" next` instead, starting each agent it lists (at once when `parallel`) with its `brief` and `task` word for word.
4. **Mark the idea** building (`stage.mjs --mark <slug> --status building`), then `node "${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs" set stage=building "engineering=<spec> built, <the runner's test counts>, review rounds <n>" "next=say: <verify it if `checkpoint.mjs verify --dir .` says so; else the next build>" --commit "Build <spec>"`.
5. **Done check:** `node "${CLAUDE_PLUGIN_ROOT}/scripts/done.mjs" build --dir .`. Do whatever it lists, then run it again.
6. **Learn:** `node "${CLAUDE_PLUGIN_ROOT}/scripts/learn.mjs" --dir .`. Proposed rules: one line each, ask which to add. Each yes: `learn.mjs --accept <kind> --dir .`, then one `builder` with its `task`.
7. **Close, in plain words, in this order:** "What people can do now:" and the `whatsNew` lines; `tryIt`; `where`; `undo`, always, as it is; `usage`; that next step (with its `why`) or "**pause**". Last, the one question: `ask` (yes: `onYes`), step 6's rules with it. Test counts and the report's path only on "**show me the detail**" or `detail: technical`.
