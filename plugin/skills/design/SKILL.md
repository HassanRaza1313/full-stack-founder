---
name: design
description: Design with Impeccable under the repo's studio rules. Pick a style family and one of three live references, then the contract, screens, critique and fixes; also audit, polish, document DESIGN.md.
argument-hint: "[redesign | critique | polish | document | <a landing page> | <any impeccable command>]"
disable-model-invocation: true
user-invocable: false
---

# /founder:design

Rules: `${CLAUDE_PLUGIN_ROOT}/references/journey.md`. Gate: `build`. This chat orchestrates: it starts each agent with its brief's path and the task, shows the founder what to pick, and reads the short reports. It never reads the briefs or Impeccable itself. Briefs: `${CLAUDE_PLUGIN_ROOT}/skills/design/briefs/`.

**The change picks the path.** No `DESIGN.md` yet, "redesign" or a look no family covers: steps 0–7. A feature on an existing design: no pick; `DESIGN.md` is the direction, so start at 2 with task "extend", and critique only the new screens. A tweak in words: step 2's tweak only. Opus decides and judges; Sonnet builds. This chat reads no design skill.
0. **The family:** `node "${CLAUDE_PLUGIN_ROOT}/scripts/moodboard.mjs" families`; show its `image` and ask: "How should it feel? Pick a number, share sites or screenshots you like, or say **not sure**." **Stop.** A number or matching words: that family. **Not sure:** pick the family that fits **Who it's for** in `plan.md`, and say why in one line. **Links, screenshots or a look no family covers:** the closest family, then `researcher` with `look.md` (their links first; it fills to 3 that mix their words with that family).
1. **Three references:** `node "${CLAUDE_PLUGIN_ROOT}/scripts/moodboard.mjs" refs --family <key>`. Show the 3 images, numbered, each with its `why`. **Stop:** they pick one and say what they'd change ("2, but greener and less busy"), or "you pick" (take 1). Save their words, as said, to `.artifacts/design/references.md`.
2. **The contract:** `architect` with `contract.md`, task "new" (or "extend"). Later changes in plain words ("rounder buttons"): `builder` with `screens.md`, task "tweak: <their words>".
3. **The screens:** `builder` with `screens.md`, task "build".
4. **The critique:** `architect` with `critique.md`.
5. **The fixes:** `builder` with `screens.md`, task "apply the fix list".
6. **Save:** `node "${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs" set "design=<family>, from <reference>, <n> screens, critique applied" "next=say: build it" --commit "Design <feature>" --add <DESIGN.md and every file the agents changed>` (from `git status`).
7. **Done check:** `node "${CLAUDE_PLUGIN_ROOT}/scripts/done.mjs" design --dir .`. Do what it lists; rerun until it passes.

**Other uses:** any other Impeccable command (`critique`, `audit`, `polish`, `document`, `generate`) goes to one `architect` with that command, `DESIGN.md` and the screens it concerns. **Landing, marketing and portfolio pages:** the product's family and `DESIGN.md` (steps 0–1 first if neither exists), then one `architect` with `contract.md`, task "persuade", which builds the page too.

Between steps, this chat doesn't check the agents' work itself (no app, no screenshots, no reading their files): `done.mjs` does.

**Close:** show two of the critique's screenshots (a wide one and a 390 px one, in `.artifacts/<date>/shots/`), then: say "**build it**" (`/founder:build`).
