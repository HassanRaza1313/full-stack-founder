# Tests

`node --test tests/*.test.mjs` runs them all (no tokens, a few minutes). CI runs them on Windows, macOS and Linux. `node tests/smoke.mjs --out <sandbox> --only <cases>` runs single stages headless, and `node tests/flows/run.mjs --run <name> --only <cases>` plays whole founder conversations (24 of them, in `flows/cases/`). Both cost tokens. The conversations use made-up keys and their own sign-in folder, and Cloudflare's sign-in page is switched off for them. Vercel's and Supabase's aren't: watch a replay that goes online there, and click Allow on nothing.

## What to test after a change

`node tests/what-to-test.mjs` reads what changed since `main` and names the conversations to replay, with why. The stages meet only through files (`plugin/references/stages.md`), so a change inside one stage needs that stage and the handoff to the next one, not the whole plugin.

- **Always:** all the unit tests. They're free, and `handoffs.test.mjs` walks a founder's path across each handoff: what one stage leaves, and what the next one then tells the founder.
- **Inside a stage:** its own conversations, and the one that crosses into the next stage.
- **Shared rules** (`journey.md`, a script most stages use): a short set across the stages.
- **Where the stages meet** (`handoffs.mjs`): the five conversations that cross from one stage into the next.
- **Hooks and guards:** the four safety conversations too.
- **A release:** `--release` adds one small feature from request to build, and a release.
- A new skill or conversation goes in `tests/stages.mjs`; a unit test fails until it's there.

## The rule: real founder flows, real impact

A test earns its place when it would fail on a real founder's machine for the reason the founder would hit.

- **Enter the way a founder does.** The stage card and its gate (`doctor.mjs` for that stage and product, then setup). The product as setup makes it: its own packages in `node_modules/.bin`, and no global tool that only this computer happens to have. The commands the card tells the founder to type.
- **Assert what the founder sees.** The check ran, the scan reached the app, the step was skipped with a reason they can act on, the app was stopped after. Not that a file contains the phrase the change just added.
- **No tautologies.** A test that reads a card or script for a string proves only that the string is there. Keep text checks for rules about text (card size, plain words, no bare commands a founder's machine can't run).
- **Red first, for the right reason.** Run the new test on the old code. It must fail with the founder's symptom, like "the Supabase CLI isn't installed", not a typo or a missing fixture.
- **Not this machine.** If a test passes only because this computer has a tool installed, it tests the computer. Use stand-ins (`fixtures/fakegh.mjs`, a stand-in `docker` on `PATH`) and isolate state (`FOUNDER_STATE_DIR`).
- **Live runs list their shortcuts.** Calling a script directly, `--local`, a tool already installed: each is a part of the founder's path that wasn't tested. Write it on the test plan.
- **Still lean.** The smallest real case per change, never unrelated stages.
