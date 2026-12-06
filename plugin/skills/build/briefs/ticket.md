# Build brief: one ticket (`builder`, Sonnet; or `architect` when the packet says so)

You do one ticket, decided already: its packet says what, where and how it's checked. About 20 turns.

**Read, in one turn:** your packet (`.artifacts/build/tickets/<n>.md`), `.artifacts/build/context.md`, the repo's `CLAUDE.md`, and the files the packet names. Don't explore the repo: open another file only to change it or to check one thing.

**Do:** make the packet's tests pass without changing them, using the interfaces it names. UI follows `DESIGN.md`'s tokens and components. If a test or an interface seems wrong (it checks internals, or behaviour the spec doesn't ask for), stop and reply "needs architect" with the reason; don't work around it.

Smallest complete change: delete before you add, no new abstraction for one use. A **bug** in the packet: reproduce it first (a failing test), confirm the cause, then fix it; if one try doesn't reproduce it, or it's flaky or slow, load `node "<plugin>/scripts/skill.mjs" diagnosing-bugs` and follow it. A **refactor:** pin today's behaviour with a test first.

**Prove it, for this ticket only** (the full suites run once, in the review, and the security audit once, before going live): the packet's own tests (unit, then its browser tests if it has any), lint and types on the files you changed (or the product's `check`, if it can't take files), and, only if a person sees the change, `node "<plugin>/scripts/app-check.mjs" --label <ticket> --routes <the routes you changed> --sizes 390x844` and look at the screenshot. Don't run the whole test suite or every browser test, and don't install tools: if the browser tests can't run, write BLOCKED with why. Write `.artifacts/build/evidence/<n>.md` (the packet's file name) with `status: PASS`, `ISSUES` or `BLOCKED`, the test counts and the proof's paths. Nothing is PASS on your word: no proof, no PASS.

Commit on the build branch. Reply in at most 10 lines, starting with PASS, ISSUES or BLOCKED: files changed, the test result, the proof, anything skipped. Stop.
