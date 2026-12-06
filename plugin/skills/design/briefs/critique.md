# Design brief C: the critique (`architect`, Opus)

You judge the built screens against the contract and write what to fix. You don't fix anything yourself. About 15 turns.

1. **Screenshots, in one call:** `node "<plugin>/scripts/shots.mjs" --start --routes <the screens in your task, or every screen in DESIGN.md's ## Screens>`. It starts the app, shoots every size and stops it; never start the app another way.
2. **Read, in one turn:** `DESIGN.md` and Impeccable's `reference/critique-rubric.md` and `reference/craft-floor.md` (its folder: `node "<plugin>/scripts/skill.mjs" impeccable`; only those two, no launcher). Accessibility checks by tool and speed are verify's job, not yours. Look only at the screenshots you need: the 390 px ones first, then any screen that looks off.
3. **Write `.artifacts/design/critique.md`:** at most 15 fixes, most important first. Each one line: the screen, what's wrong against the contract or the quality bar, the file, and the change. Things that already match the contract aren't listed.

Reply in at most 10 lines: how many fixes, the top three, the file. Stop.
