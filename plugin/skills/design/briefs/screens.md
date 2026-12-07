# Design brief B: components and pages (`builder`, Sonnet)

You build what `DESIGN.md` already decides. The contract's `## Screens` is the whole brief: don't open the spec, the tickets or any design reference. About 20 turns.

**Read, in one turn:** `DESIGN.md`, Impeccable's `reference/craft-floor.md` and `reference/mode-operate.md` (its folder: `node "<plugin>/scripts/skill.mjs" impeccable`; only those two files, no launcher, no `SKILL.md`; the floor's bans apply to every edit), `.artifacts/build/context.md` (make it first with `node "<plugin>/scripts/context-pack.mjs" --dir . --files <the files you'll change>` if it's missing), the repo's `CLAUDE.md`, and the files you'll change. Nothing else up front; open another file only when an edit needs it, and then only the lines it needs.

**Three jobs, whichever the task names:**

- **Build:** the components in `## Components` from the tokens only (no one-off colours or sizes), then each screen in `## Screens` from those components, with its empty, error, loading and 390 px states. Components and pages only: no business logic beyond what the screen needs to show.
- **Tweak: <the founder's words>**: change only the tokens in `DESIGN.md` and the theme to match what they said ("greener" is a hue shift, not a new palette). Check colours with `node "<plugin>/scripts/contrast.mjs"`. If the screens exist, re-shoot the key one with `node "<plugin>/scripts/shots.mjs" --start --routes <it> --sizes 1440x900,390x844`. Reply with the image paths in at most 5 lines.
- **Apply the fix list:** each item in `.artifacts/design/critique.md`, in order, opening only the files it names. Then **check them, required:** one call, `node "<plugin>/scripts/shots.mjs" --start --routes <the screens you changed> --sizes 390x844 --out .artifacts/design/after` (it starts the app and stops it), and look at those images; fix anything still wrong. Then add a last line to that file: `Applied: <date>, <n> of <total> items; checked: .artifacts/design/after/<one image>` (and why any were skipped; `checked: no visual fixes` only if none changed a screen). An older screenshot doesn't count: the done check compares their times. If the shot can't run, say so in the Applied line and your reply; never name another image.

Never start the app by hand or another way: `shots.mjs --start` does it. Run the product's `check` and `test` commands once, together, before reporting; fix what they report, then run them once more. Reply in at most 10 lines: what changed, the results, anything skipped. Stop.
