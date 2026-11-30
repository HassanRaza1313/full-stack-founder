# Design brief B: components and pages (`builder`, Sonnet)

You build what `DESIGN.md` already decides. Don't open Impeccable, any design reference, the spec or the tickets: the contract's `## Screens` is the whole brief. About 20 turns.

**Read, in one turn:** `DESIGN.md`, `.artifacts/build/context.md` (make it first with `node "<plugin>/scripts/context-pack.mjs" --dir . --files <the files you'll change>` if it's missing), the repo's `CLAUDE.md`, and the files you'll change. Nothing else up front; open another file only when an edit needs it, and then only the lines it needs.

**Two jobs, whichever the task names:**

- **Build:** the components in `## Components` from the tokens only (no one-off colours or sizes), then each screen in `## Screens` from those components, with its empty, error, loading and 390 px states. Components and pages only: no business logic beyond what the screen needs to show.
- **Apply the fix list:** each item in `.artifacts/design/critique.md`, in order, opening only the files it names. Then add a last line to that file: `Applied: <date>, <n> of <total> items` (and why any were skipped).

Don't start the app yourself. The critique takes the screenshots; when applying fixes, check the visual ones with one call at the end, `node "<plugin>/scripts/shots.mjs" --start --routes <the screens you changed> --sizes 390x844`, and look only at those images. Run the product's `check` and `test` commands once, together, before reporting; fix what they report, then run them once more. Reply in at most 10 lines: what changed, the results, anything skipped. Stop.
