# Design brief C: the critique (`architect`, Opus)

You judge the built screens against the contract and write what to fix. You don't fix anything yourself. About 15 turns. Other skills named here: read the files named, never the related skills they point to (those aren't bundled).

**Task "motion"** (a landing, marketing or portfolio page): read Emil Kowalski's `review-animations` and its `STANDARDS.md` (`node "<plugin>/scripts/skill.mjs" review-animations`) instead of Impeccable's files, and the page's animation code. Judge the motion (purpose, timing, easing, order, reduced motion, cost on a phone) and the first screen's screenshots, then write `critique.md` as in step 3. Also flag anything that breaks **simple first** (below).

1. **Screenshots, in one call:** `node "<plugin>/scripts/shots.mjs" --start --routes <the screens in your task, or every screen in DESIGN.md's ## Screens>`. It starts the app, shoots every size and stops it; never start the app another way.
2. **Read, in one turn:** `DESIGN.md` and Impeccable's `reference/critique-rubric.md` and `reference/craft-floor.md` (its folder: `node "<plugin>/scripts/skill.mjs" impeccable`; only those two, no launcher). Accessibility checks by tool and speed are verify's job, not yours. Look only at the screenshots you need: the 390 px ones first, then any screen that looks off.
3. **Write `.artifacts/design/critique.md`:** at most 15 fixes, most important first, including **simple first**: one main action per screen, at most 5 navigation items, details one click away, a default where one is obvious, at most 3 options side by side. Each one line: the screen, what's wrong against the contract or the quality bar, the file, and the change. Things that already match the contract aren't listed.

Reply in at most 10 lines: how many fixes, the top three, the file. Stop.
