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
0. **Suggest, don't quiz.** Read `node "${CLAUDE_PLUGIN_ROOT}/scripts/moodboard.mjs" families`, pick the family that fits **Who it's for** in `plan.md` (and the brand, if any), then run `moodboard.mjs refs --family <key>`. Show the 3 images, numbered, and say: "For <their customers> I'd go <family>. Pick one and say what you'd change, or say **other styles**." **Stop.**
1. **Only if asked:** "other styles": show the family sheet (`image`); they pick a number; rerun `refs`. Own links or a look no family covers: `researcher` with `look.md`, then `refs`. "You pick": take 1. **"Not sure"** or torn between two: offer "**see it on my app**" (about 4 minutes): `builder` with `preview.md`, task "styles: <the numbers>"; show its shots; they point. Save their pick and words to `.artifacts/design/references.md`. Motion isn't asked: product screens are calm, landing pages expressive; 3D only when they ask for it ("make it 3D", "wow").
2. **The contract:** `architect` with `contract.md`, task "new" (or "extend"). Later changes in plain words ("rounder buttons"): `builder` with `screens.md`, task "tweak: <their words>".
3. **The screens:** `builder` with `screens.md`, task "build".
4. **The critique:** `architect` with `critique.md`.
5. **The fixes:** `builder` with `screens.md`, task "apply the fix list".
6. **Save:** `node "${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs" set "design=<family>, from <reference>, <n> screens, critique applied" "next=say: build it" --commit "Design <feature>" --add <DESIGN.md and every file the agents changed>` (from `git status`).
7. **Done check:** `node "${CLAUDE_PLUGIN_ROOT}/scripts/done.mjs" design --dir .`. Do what it lists; rerun until it passes.

**Other uses:** another Impeccable command: `critique` with an `architect`, the others (`polish`, `document`…) with a `builder`, each with the command, `DESIGN.md` and the screens it concerns. **Landing, marketing and portfolio pages** ("**make it stand out**" adds one signature effect): the product's family and `DESIGN.md` (steps 0–1 first if neither exists), then `architect` + `contract.md` "persuade" (the plan; "stand out" if asked), `builder` + `screens.md` "build the page", `architect` + `critique.md`, task "motion", `builder` + `screens.md` "apply the fix list". Say its motion in one line; **calmer** or **make it 3D** changes it.

**Close:** show two of the critique's screenshots (a wide one and a 390 px one, in `.artifacts/<date>/shots/`), then: say "**build it**" (`/founder:build`).
