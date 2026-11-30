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
1. **Directions:** `architect` with `contract.md`, task "directions". It also writes the contract for its recommended direction. Show the founder the 2 or 3 directions (their names, one line each and the preview images), recommended first. **Stop:** they pick.
2. **Only if they pick another:** `architect` with `contract.md`, task "switch the contract to <the pick>". Picking the recommended one needs no agent.
3. **The screens:** `builder` with `screens.md`, task "build".
4. **The critique:** `architect` with `critique.md`.
5. **The fixes:** `builder` with `screens.md`, task "apply the fix list".
6. **Save:** `node "${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs" set "next=say: build it" --commit "Design <feature>" --add <DESIGN.md and every file the agents changed>` (from `git status`).
7. **Done check:** `node "${CLAUDE_PLUGIN_ROOT}/scripts/done.mjs" design --dir .`. Do whatever it lists, then run it again. The stage isn't finished until it passes.

**Other uses:** any other Impeccable command (`critique`, `audit`, `polish`, `document`, `generate`) goes to one `architect` with that command, `DESIGN.md` and the screens it concerns. Landing, marketing and portfolio pages use MengTo's `build-awwwards-quality-sites` instead, in one `architect` with the same contract rules. `no-ai-design-slop` is the quality bar for every UI change; no other design skills.

**Why the split:** in a measured run, one Opus agent doing all of this grew to 146k tokens a turn and used 5.5M. With the contract as the only hand-over, Opus still makes every design decision, and no one re-reads the references.

Between steps, this chat doesn't check the agents' work itself (no app, no screenshots, no reading their files): `done.mjs` does.

**Close:** show two of the critique's screenshots (a wide one and a 390 px one, in `.artifacts/<date>/shots/`), then: say "**build it**" (`/founder:build`).
