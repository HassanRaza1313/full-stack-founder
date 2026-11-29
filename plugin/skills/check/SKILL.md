---
name: check
description: Use when the user shares a product idea, or something they've worked on, and wants to know if it's any good ("check my idea", "is this worth building?", "what do you think of…"). Captures their idea first (a few questions, scaled to how far along they are), then research, what's promising and what's risky, a plain verdict and sharper versions. About 10 minutes.
argument-hint: "<idea, in your words> | <saved idea>"
---

# /founder:check

Stage 1 of 3: **Check → Prove → Build**. The question: is this worth a closer look? Rules: `${CLAUDE_PLUGIN_ROOT}/references/journey.md`, `knowledge.md`, `verdict.md`. Gate: `ideas`.

**The expert work is startup-design's** (Fast Track, Light tier): its pre-flight, brainstorm and research waves 1 and 2. Its folder is `SD` = `${CLAUDE_PLUGIN_ROOT}/vendor/startup-skill/startup-design`. **Don't read its files in this chat:** each agent reads the parts it needs, by path. This chat only talks to the founder and writes the verdict, which keeps it light. **Wait for every agent's result** before the next step; never end your turn while one is working.

**Trial mode** (no workspace yet: `workspace.mjs show` says `workspace: null`): nothing needs setting up. `F` is `<trialDir>/<slug>`, `/founder:idea add` and step 6 are skipped, and the lint in step 5 is skipped if Node isn't installed. The close offers "**Keep it**": that sets up a private place on GitHub just in time (journey.md's **Gate**, stage `ideas`; about 5 minutes), which moves this idea in. Then add it to the catalog (`skills/idea/SKILL.md`, `add`, with the brief's one-line description: no extra question) and record it as step 6 does; the record needs that catalog entry. "Keep it" is the founder's yes to creating the private workspace.

1. **The idea.** A saved idea: resolve it as `/founder:idea` does. New text: save it first with `/founder:idea add` (one confirm). Folder `F` = `<workspace>/ideas/<slug>/`, or for an adopted product its knowledge folder (`where.mjs`).
2. **Capture it first,** unless `F/00-intake/brief.md` is already confirmed: follow `${CLAUDE_PLUGIN_ROOT}/skills/capture/SKILL.md` (how far along they are, then only the questions that fits). Everything below works from the confirmed brief.
3. **Research: 4 `researcher` agents in ONE message.** Each is told: read `F/00-intake/brief.md` (and `plan-vs-code.md` if there is one), `SD/references/research-principles.md` and its wave file, apply the Light tier from `SD/references/research-scaling.md`, answer the brief's **Open, for research** points that fall in its wave, and save to `F/01-discovery/raw/<name>.md`. If who it's for is open, `market` proposes the 2 or 3 likeliest audiences, with evidence:
   - `market` and `timing-rules` from `SD/references/research-wave-1-market.md` (the second also covers startup-design's pre-flight: a dominant player, a past failure, a regulatory blocker)
   - `competitors` and `how-they-sell` from `SD/references/research-wave-2-competitors.md`
4. **Then 3 `analyst` agents.** First one, reading the brief, the raw files, `SD/references/research-synthesis.md` and the Phase 2 (Brainstorm) section of `SD/SKILL.md`: `F/01-discovery/research-synthesis.md` and `F/00-intake/brainstorm.md` (3 variations). Then two in ONE message, each reading only the brief and the synthesis, neither seeing the other:
   - `F/01-discovery/case-for.md`: the opportunity, why now, what's unique, the strongest version.
   - `F/01-discovery/case-against.md`: what people use instead and why they won't switch or pay, who tried and failed, what's hard.
   Each point cites a file or says it's a guess. Under 400 words each, in plain words.

   Then one more `analyst`, reading the brief, both cases and the brainstorm: `F/01-discovery/version-2.md`, **a stronger version**. It keeps the founder's idea and changes it only where the case against hurts most. It counts only with **a clear selling point** (why a customer would pick it) and **a clear difference** from what people use today, both cited; otherwise the file says "Yours is the strongest version we found", and why. It gets its own light by the same rules, lists each change with the problem it solves, and marks every change untested until Prove. Under 300 words.
5. **The verdict.** Read the two cases, `version-2.md`, the brainstorm and the synthesis's summary, then write `F/verdict.md` exactly as `verdict.md` (references) says, including **What we filled in** for each open point the research answered (for example the audience it found) and, for code, one line on where plan and code disagree. Run `node "${CLAUDE_PLUGIN_ROOT}/scripts/stage.mjs" --lint F/verdict.md` once and fix what it lists, in one edit.
6. **Record it, in one call:** `node "${CLAUDE_PLUGIN_ROOT}/scripts/stage.mjs" --record <slug> --stage check --light <light> --next "say: prove <name>" --tokens <the agents' total>`. It labels the idea, updates its card, logs the run, refreshes the index, commits only this idea's folder and pushes.
7. **Close:** show the verdict in the chat, as written. Never publish it as a page or artifact, and don't call a publishing tool for it, even if one is offered: it's private until the founder says otherwise. Then the choice, in plain words, whatever the light:
   - "**Prove it**": say `prove <name>` **in a new chat**. If there's a stronger version, Prove tests yours and it together, in the same conversations, and the board says which to build; you decide. Everything is saved, and a fresh chat costs far less.
   - "**Build it anyway**": the verdict is advice, not a gate. Say `build <name> anyway`: it's recorded as your call (`decisions/<date>-your-call.md`, with what was skipped), and the build reads what's here.
   - "**Park it**": say `park <name>`.
   - For code brought in by Capture: carry on with adopt's steps 5 to 8 (the plan forward, your ideas reviewed, lean-code rules, save), then this choice.
