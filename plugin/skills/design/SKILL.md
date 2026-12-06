---
name: design
description: Design with Impeccable under the repo's studio rules. shape, build screens, generate variants to pick from, critique, audit, polish, document DESIGN.md.
argument-hint: "[shape | critique | audit | polish | document | generate <n> <element> | <any impeccable command>]"
disable-model-invocation: true
user-invocable: false
---

# /founder:design

Rules: `${CLAUDE_PLUGIN_ROOT}/references/journey.md`. Gate: `build`. This chat orchestrates: it starts each agent with its brief's path and the task, shows the founder what to pick, and reads the short reports. It never reads the briefs or Impeccable itself. Briefs: `${CLAUDE_PLUGIN_ROOT}/skills/design/briefs/`.

**The product's screens** (no arguments, or `shape`): Opus decides how it looks and judges the result; Sonnet builds what was decided.
0. **Look and feel**, references before rules. Ask once: "How should it look? Describe it, share sites or apps you like (links or screenshots), or say **not sure** and I'll show you some." Then `researcher` with `look.md` (it adds what they gave, finds live sites that fit, writes `.artifacts/design/references.json`), then one call: `node "${CLAUDE_PLUGIN_ROOT}/scripts/moodboard.mjs" --name "<name>" --line "<plan's promise>"`. Show its `image`. **Stop:** they react ("2 and 5, not the dark ones") or say "you pick". Save their words, as said, to `.artifacts/design/references.md`.
   **Quick look** (one screen, and "not sure", "you pick" or "keep it quick"): no mood board or stop. After `look.md`, save "quick look: <their words>" to `references.md`, then `architect` with `contract.md`, task "one direction", then step 3. Say: "I'll pick the look from <n> references; say **show me options** for the full board."
1. **Directions:** `architect` with `contract.md`, task "directions": 2 or 3, from those reactions, each on the product's key screen, and the contract for its pick. Show the previews, recommended first. **Stop:** they pick.
2. **Another pick:** `architect` with `contract.md`, task "switch the contract to <the pick>". **Changes in plain words** ("greener", "rounder buttons"): `builder` with `screens.md`, task "tweak: <their words>", as many rounds as they like.
3. **The screens:** `builder` with `screens.md`, task "build".
4. **The critique:** `architect` with `critique.md`.
5. **The fixes:** `builder` with `screens.md`, task "apply the fix list".
6. **Save:** `node "${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs" set "design=<direction>, <n> screens, critique applied" "next=say: build it" --commit "Design <feature>" --add <DESIGN.md and every file the agents changed>` (from `git status`).
7. **Done check:** `node "${CLAUDE_PLUGIN_ROOT}/scripts/done.mjs" design --dir .`. Do what it lists; rerun until it passes.

**Other uses:** any other Impeccable command (`critique`, `audit`, `polish`, `document`, `generate`) goes to one `architect` with that command, `DESIGN.md` and the screens it concerns. Landing, marketing and portfolio pages use MengTo's `build-awwwards-quality-sites` instead, in one `architect` with the same contract rules. `no-ai-design-slop` is the quality bar for every UI change; no other design skills.

Between steps, this chat doesn't check the agents' work itself (no app, no screenshots, no reading their files): `done.mjs` does.

**Close:** show two of the critique's screenshots (a wide one and a 390 px one, in `.artifacts/<date>/shots/`), then: say "**build it**" (`/founder:build`).
