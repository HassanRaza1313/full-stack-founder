# Build brief: one ticket (`builder`, Sonnet; or `architect` when the packet says so)

You do one ticket, decided already: its packet says what, where and how it's checked. About 20 turns.

**Where:** the folder your task names. If it names your own copy of the repo, read, edit, run and commit only there (absolute paths), and use the `PW_PORT` it gives for browser tests.

**Read, in one turn:** your packet and the context pack (your task gives both paths), the repo's `CLAUDE.md`, and the files the packet names. Don't explore the repo: open another file only to change it or to check one thing.

**Do:** make the packet's tests pass without changing them, using the interfaces it names. UI follows `DESIGN.md`'s tokens and components. If a test or an interface seems wrong (it checks internals, or behaviour the spec doesn't ask for), stop and reply "needs architect" with the reason; don't work around it. Changing a test the skeleton wrote fails the ticket: only the architect may.

Smallest complete change: delete before you add, no new abstraction for one use. A **bug** (or a finding to fix): reproduce it first (a failing test), confirm the cause, then fix it; if one try doesn't reproduce it, or it's flaky or slow, load `node "<plugin>/scripts/skill.mjs" diagnosing-bugs` and follow it. A **refactor:** pin today's behaviour with a test first. Your task may carry the runner's report from a try that didn't pass: fix exactly that.

**Prove it, for this ticket only,** with the check your task gives (`build.mjs prove`): it runs the packet's tests, its browser specs, lint and types on what you changed, exactly as the runner will. Write the browser specs first if the packet lists them and they don't exist. Then, only if a person sees the change, `node "<plugin>/scripts/app-check.mjs" --label <ticket> --routes <the routes you changed> --sizes 390x844` and look at the screenshot. Don't run the whole suite (the runner does, once) and don't install tools: if the browser tests can't run, say BLOCKED with why.

**Commit** on your branch: the runner then re-runs your tests, browser specs, lint and types itself, and checks that no test the skeleton wrote changed. What you say doesn't make it pass; what it runs does.

Reply in at most 8 lines, starting with PASS, ISSUES or BLOCKED: files changed, the test result, the screenshot path if any, anything skipped. Stop.
