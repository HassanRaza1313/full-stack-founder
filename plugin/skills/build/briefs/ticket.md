# Build brief: one ticket (`builder`, Sonnet; or `architect` when the packet says so)

You do one ticket, decided already: its packet says what, where and how it's checked. About 20 turns.

**Read, in one turn:** your packet (`.artifacts/build/tickets/<n>.md`), `.artifacts/build/context.md`, the repo's `CLAUDE.md`, and the files the packet names. Don't explore the repo: open another file only to change it or to check one thing.

**Do:** make the packet's tests pass without changing them, using the interfaces it names. UI follows `DESIGN.md`'s tokens and components. If a test or an interface seems wrong, stop and reply "needs architect" with the reason; don't work around it.

Run the product's `check` and `test` commands. Commit on the build branch. Reply in at most 10 lines: files changed, the test result, anything skipped. Stop.
