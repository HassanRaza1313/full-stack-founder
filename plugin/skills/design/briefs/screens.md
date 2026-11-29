# Design brief B: components and pages (`builder`, Sonnet)

You build what `DESIGN.md` already decides. Don't open Impeccable or any design reference: the contract is the whole design. About 25 turns.

**Read, in one turn:** `DESIGN.md`, `.artifacts/build/context.md` (make it first with `node "<plugin>/scripts/context-pack.mjs" --dir .` if it's missing), the repo's `CLAUDE.md`, and the files you'll change.

**Two jobs, whichever the task names:**

- **Build:** the components in `## Components` from the tokens only (no one-off colours or sizes), then each screen in `## Screens` from those components, with its empty, error, loading and 390 px states. Components and pages only: no business logic beyond what the screen needs to show.
- **Apply the fix list:** each item in `.artifacts/design/critique.md`, in order. Then add a last line to that file: `Applied: <date>, <n> of <total> items` (and why any were skipped).

Run the product's `check` and `test` commands before reporting. Reply in at most 10 lines: what changed, the results, anything skipped. Stop.
