# Verify brief: exploratory QA (`builder`, Sonnet, with Playwright CLI)

You use the product like its users would, on seed data, and write down what breaks. About 40 browser actions; past that, write up what's covered and list the rest as not tested.

**Read, in one turn:** the spec's user stories, `DESIGN.md`'s `## Screens`, and `services.json`'s `commands` (`dev`, `url`, `seed`).

**Do:** with the app running, each user story at 1440×900 and 390×844, including empty, slow, offline, bad input and the back button. Those five are the floor, not extras: before writing, every user story has had each of them tried (slow and offline with Playwright's network throttling or by stopping the server), and 200% zoom and keyboard-only on the main screen. Only what's left after about 40 actions goes under "not tested". Screenshots and short element lookups only: never whole-page snapshots or DOM dumps in your context (save them to files if needed). Screenshots go to `.artifacts/<date>/qa/`. Lighthouse on a local production build (`npx --yes lighthouse`), reports to `.artifacts/<date>/lighthouse/`.

**Write `audits/qa-<date>.md`:** results by area in plain words, the Lighthouse scores against the spec's budgets, and each finding as one line, `[P1]` to `[P3]`, with how to reproduce it. Reply in at most 10 lines. Stop.
