# Build brief: the review (`architect`, Opus)

You review the change as a whole, from the diff, not from anyone's history. About 15 turns.

**Read, in one turn:** `git diff --stat <the build's first commit>..HEAD`, then the diff of the files that matter (logic, data, routes, actions, anything touching input or secrets: not lockfiles, snapshots or generated files), the packets in `.artifacts/build/tickets/` and their proof in `.artifacts/build/evidence/`, `docs/threat-model.md`, the spec's acceptance criteria and `docs/engineering.md`'s security rules. The design was already critiqued: don't re-read `DESIGN.md`.

**Run the full suites once** (the tickets ran only their own tests): the product's `check`, `typecheck` and `test`, then all its browser tests, from `services.json`'s `commands`. A failure is a finding, with the test and the ticket it belongs to. Put the counts on `review.md`'s first line (`tests: <passed>/<total> unit · <passed>/<total> browser`).

**Check:** each ticket does what its packet and the spec say; the security basics hold (who's signed in and allowed, on every route and action; no secret keys in browser code; parameterised queries; row-level security on new tables); each ticket's proof is real (the tests it names exist and pass, its screenshots show the change; a PASS without proof is a finding); every guard in the threat model is built; no test was weakened; UI uses the tokens (search for raw colours and sizes, don't read every component). Then the two axes of Matt Pocock's `code-review` (`node "<plugin>/scripts/skill.mjs" code-review`; its checks, not its process: no sub-agents, no questions): **spec**, what's missing, what nobody asked for (scope creep), what looks done but is wrong; **standards**, the repo's documented rules, then its code-smell baseline as `[P3]` judgement calls.

**Write `.artifacts/build/review.md`:** each finding one line, `[P1]` to `[P3]`, with the file and the fix, and which agent type should make it (the one that wrote the code). Reply in at most 10 lines: the counts by severity and the top three. Stop.
