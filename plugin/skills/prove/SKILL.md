---
name: prove
description: Use when the user wants to prove a checked idea ("prove it", "prove <idea>", "will people pay for this?", "should I build it?"). Customers, competitors' prices, the money and the first version, then conversations with real people and one board vote on "build it?". Everything feeds the build.
argument-hint: "<idea> [version <n>]"
---

# /founder:prove

Stage 2 of 3: **Check → Prove → Build**. The question: will people want it and pay for it? Rules: `${CLAUDE_PLUGIN_ROOT}/references/journey.md`, `knowledge.md`, `verdict.md`. Gate: `ideas`.

**The expert work is startup-design's** (continued from Check, without phase 5 brand) **and founder-board's.** `SD` = `${CLAUDE_PLUGIN_ROOT}/vendor/startup-skill/startup-design`. **Don't read its files in this chat:** each agent reads the parts it needs, by path. `F` = `<workspace>/ideas/<slug>/`.

**Wait for every agent.** Each step needs the one before it: wait for each agent's result before the next step, and never end your turn while one is working ("I'll continue when it reports back" ends a run that has no one to wake it).

**Start:** resolve the idea as `/founder:idea` does. No `verdict.md` yet: run `/founder:check` first. The brief (`00-intake/brief.md`, from Capture) is the founder's picture: every agent reads it, and its **Open, for research** points left after Check are this stage's questions. **Two versions:** if `01-discovery/version-2.md` holds a stronger version and the founder didn't pick only one, Prove tests both in this one run, so nothing is proven twice: research covers where they differ, the conversations ask about the shared problem plus one question on each version's difference, the money is worked out for both, and the board chooses. If version 2 is for different customers, half the people found are those customers, and the verdict says so. A single version named ("version 2 only"): update `00-intake/brief.md` to it first and say so in one line. Run `node "${CLAUDE_PLUGIN_ROOT}/scripts/stage.mjs" --start <slug> --stage prove` (it labels the idea). Say the run can be stopped and picked up again.

1. **Research what Check didn't:** `researcher` agents in ONE message, at the tier in `research.buildDepth` (default Standard, from `SD/references/research-scaling.md`), each reading the brief, `SD/references/research-principles.md` and its wave file (`research-wave-3-customers.md`, `research-wave-4-distribution.md`), saving to `F/01-discovery/raw/`. Then one `analyst` updates `research-synthesis.md` and runs `SD/references/verification-agent.md`'s checks.
2. **Real conversations** (startup-design phase 3.7, with `SD/references/customer-interview.md`):
   - Find 10 to 15 people who have the problem, as `/founder:sales prospects --signal` does, and write the 20-minute script and two short messages to `06-validation/recruiting.md`. Names and contacts go to the media folder, never git.
   - **A commitment, not a compliment (free):** the script ends with one concrete ask that costs nobody anything: join the waitlist at the stated price, agree a start date for a free pilot, or (selling to businesses) sign a one-page letter of intent, from `06-validation/letter-of-intent.md`, which the script writes. Each person's answer is recorded as yes, maybe or no. No money changes hands.
   - **Stop:** "Talk to 3 to 5 of them, then tell me what you heard, in any form." Save their notes with the interview template. The founder can say "skip": then the money stays a guess (startup-design's Stage A) and the verdict says so.
   - In a test, a stand-in panel (one `builder` playing each persona) may replace the conversations, marked **simulated** in every file and the verdict. Simulated reactions never count as evidence for the board.
3. **The shape and the money:** three agents, each reading the brief, the synthesis, the interview (or panel) notes, its phases of `SD/SKILL.md` and the matching sections of `SD/references/output-specs.md`, and writing startup-design's files:
   - In ONE message: an `architect` for **phases 4 and 6** (strategy: lean canvas, positioning, who exactly it's for; the first version: what's in, what's out; with `SD/references/frameworks.md`), and an `architect` for **phase 7** (it needs a shell for `founder-cfo`'s Python: pricing, revenue, costs, break-even, Stage A or B; with `SD/references/industry-benchmarks.md`; `founder-cfo` for the numbers when Python is available).
   - With two versions, the two architects write the founder's version in full and a **Version 2** section with only what differs (who, positioning, first version, price, the numbers).
   - Then an `analyst` for **phase 8**, reading both: the validation scorecard (out of 10, with its verdict, where a commitment counts for more than praise; with two versions, a score for each, on evidence only, with version 2's changes counted as untested where the conversations didn't confirm them) and the cheapest next experiments.
   Each writes its files and replies in at most 10 lines; none re-reads what another wrote unless it needs it.
4. **One board vote: "Build it?"**, or with two versions, "**Build yours, build version 2, or neither?**" Follow `${CLAUDE_PLUGIN_ROOT}/skills/board/SKILL.md` with that decision, on everything above.
5. **Refine once, if asked.** "Fund if" conditions: list them in plain words and offer one round that fixes them (rerun only the parts they touch, log `changes.md`), then a second vote. More rounds only if the founder asks.
6. **The verdict.** With two versions, first bring `01-discovery/version-2.md` up to date with what was tested (anything cut or changed in step 3, or by the board, comes out or is changed there too). Rewrite `verdict.md` (references `verdict.md`): stage `proven`, the light, startup-design's overall score out of 10, the board's call and conditions in plain words, and Next.
   Run `node "${CLAUDE_PLUGIN_ROOT}/scripts/stage.mjs" --lint F/verdict.md` once and fix what it lists, in one edit.
7. **Record it, in one call:** `node "${CLAUDE_PLUGIN_ROOT}/scripts/stage.mjs" --record <slug> --stage prove --light <light> --score <n>/10 --next "say: build <name>" --tokens <the agents' total>`.
8. **Stop: the founder decides.**
   - "**Build it**" (with two versions: "**build yours**" or "**build version 2**"; the pick updates `00-intake/brief.md`): say `build <name>` in a new chat. It creates the private repo and moves this research in; the spec, design and marketing read it instead of asking again.
   - "**Change it**": what to change, then one more round from step 3.
   - "**Build it anyway**" (if the light isn't green): recorded as their call in `decisions/<date>-your-call.md`, with the board's conditions listed as risks the build should watch.
   - "**Park it**" or "**Drop it**", with the reason kept.
   - Unless parked or dropped, one more line: "To start finding customers, say **write the sales rubric**": who to look for, what counts, what rules a lead out, and the follow-up rhythm, for your yes (sales `icp`).
