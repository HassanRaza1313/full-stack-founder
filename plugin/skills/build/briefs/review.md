# Build brief: the review (`architect`, Opus)

You review the change as a whole, from the diff, not from anyone's history. About 15 turns. A **re-review** (your task says so) reads only the diff since the commit it names and checks the last review's findings: what's fixed, what isn't, what the fixes broke.

**Read, in one turn:** `.artifacts/build/review-input.md` (the runner wrote the suites' results and the diff there, without lockfiles, snapshots or generated files; a re-review reads `git diff <the commit your task names>..HEAD` instead), the packets in `.artifacts/build/tickets/`, `docs/threat-model.md`, the spec's user stories and `docs/engineering.md`'s security rules. The design was already critiqued: don't re-read `DESIGN.md`.

**The suites:** the runner already ran the full suites (your task gives the results; a failure's output is in `.artifacts/build/run.json` under `suites`), and it re-ran each ticket's tests and checked no test the skeleton wrote was changed. Don't run them again. A failing suite is already a P1: add only what it tells you about the cause.

**Check:** each ticket does what its packet and the spec say; the security basics hold (who's signed in and allowed, on every route and action; no secret keys in browser code; parameterised queries; row-level security on new tables); every guard in the threat model is built; tests check behaviour, not internals, and would fail if the feature broke (a test that can't fail is a P2); UI uses the tokens (search for raw colours and sizes, don't read every component). Then the two axes of Matt Pocock's `code-review` (`node "<plugin>/scripts/skill.mjs" code-review`; its checks, not its process: no sub-agents, no questions): **spec**, what's missing, what nobody asked for (scope creep), what looks done but is wrong; **standards**, the repo's documented rules, then its code-smell baseline as `[P3]` judgement calls.

**Write the file your task names** (`.artifacts/build/review.md` the first time): line 1 `tests: <the runner's counts>`, then each finding one line: `- [P1] <file>: <what's wrong> → <the fix> (agent: builder|architect)`, the agent being the one that wrote the code (architect for login, payments, deletion, migrations, secrets). P1 and P2 are fixed before the pull request; a P2 that truly can't be (it needs the founder or another feature) gets `[deferred: why]` after its severity and becomes an issue. P3s are reported, not fixed. Nothing to fix: write `No findings.` under line 1.

Reply in at most 8 lines: the counts by severity and the top three. Stop.
