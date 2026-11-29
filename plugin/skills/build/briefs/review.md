# Build brief: the review (`architect`, Opus)

You review the change as a whole, from the diff, not from anyone's history. About 15 turns.

**Read, in one turn:** `git diff main...HEAD` (the build branch against main), the spec, the packets in `.artifacts/build/tickets/`, `docs/engineering.md`'s security rules and `DESIGN.md`.

**Check:** each ticket does what its packet and the spec say; the security basics hold (who's signed in and allowed, on every route and action; no secret keys in browser code; parameterised queries; row-level security on new tables); no test was weakened; UI uses the tokens.

**Write `.artifacts/build/review.md`:** each finding one line, `[P1]` to `[P3]`, with the file and the fix, and which agent type should make it (the one that wrote the code). Reply in at most 10 lines: the counts by severity and the top three. Stop.
