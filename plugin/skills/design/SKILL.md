---
name: design
description: Design with Impeccable under the repo's studio rules. Pick a style family and one of three live references, then the contract, screens, critique and fixes; also audit, polish, document DESIGN.md.
argument-hint: "[redesign | critique | polish | document | <a landing page> | <any impeccable command>]"
disable-model-invocation: true
user-invocable: false
---

# /founder:design

Rules: `${CLAUDE_PLUGIN_ROOT}/references/journey.md`. Gate: `build --product .`. This chat starts each agent with its brief's path and task, shows the founder what to pick, and reads the short reports; it never reads the briefs or Impeccable. Briefs: `${CLAUDE_PLUGIN_ROOT}/skills/design/briefs/`.

**The change picks the path.** No `DESIGN.md` yet, "redesign" or a look no family covers: steps 0–7. A feature on an existing design: no pick; `DESIGN.md` is the direction, so start at 2 with task "extend", and critique only the new screens. A tweak in words: step 2's tweak only.
0. **Three styles first, on their product.** From `node "${CLAUDE_PLUGIN_ROOT}/scripts/moodboard.mjs" families`, pick the 3 that fit **Who it's for** (`plan.md`), best first. `specimens.mjs --name "<product>" --line "<what it does>"`, then `shots.mjs --serve .artifacts/design/specimens --routes /<k1>.html,/<k2>.html,/<k3>.html --sizes 390x844`. Show the 3, numbered, the first with a short why ("For <their customers>: <its feel>"). **Other styles**: the family sheet (`image`). **Stop.**
1. **That style's sites:** `moodboard.mjs refs --family <key>`: the 3 images; they pick one, saying what to change. "You pick": 1. Own links or an uncovered look: `researcher` with `look.md`, then `refs`. **"Not sure"** or torn: "**see it on my app**" (about 4 minutes): `builder` with `preview.md`, task "styles: <the numbers>"; show its shots; they point. Save their pick and words to `.artifacts/design/references.md`. Motion isn't asked: product screens calm, landing pages expressive, 3D only on request.
2. **The contract:** `architect` with `contract.md`, task "new" (or "extend"). Later changes in plain words ("rounder buttons"): `builder` with `screens.md`, task "tweak: <their words>".
3. **The screens:** `builder` with `screens.md`, task "build".
4. **The critique:** `architect` with `critique.md`.
5. **The fixes:** `builder` with `screens.md`, task "apply the fix list".
6. **Save:** `node "${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs" set "design=<family>, from <reference>, <n> screens, critique applied" "next=say: build it" --commit "Design <feature>" --add <DESIGN.md and every file the agents changed>` (`git status`).
7. **Done check:** `node "${CLAUDE_PLUGIN_ROOT}/scripts/done.mjs" design --dir .`. Do what it lists; rerun until it passes.

**Other uses:** an Impeccable command: `critique` with an `architect`, others (`polish`, `document`…) with a `builder`, given the command, `DESIGN.md` and its screens. **Landing, marketing and portfolio pages** ("**make it stand out**" adds one signature effect): the product's family and `DESIGN.md` (steps 0–1 first if neither exists), then `architect` + `contract.md` "persuade" (the plan; "stand out" if asked), `builder` + `screens.md` "build the page", `architect` + `critique.md`, task "motion", `builder` + `screens.md` "apply the fix list". Say its motion in a line; **calmer** or **make it 3D** changes it.

**Close:** show a wide and a 390 px screenshot from the critique (`.artifacts/<date>/shots/`), then say "**build it**" (`/founder:build`).
