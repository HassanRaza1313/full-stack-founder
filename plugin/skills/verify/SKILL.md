---
name: verify
description: Release-candidate check, run locally. Exploratory QA in a real browser, Lighthouse, free security scanners (gitleaks, Semgrep, a who-sees-what test), security and dependency audits; every finding filed. (Per-PR checks are CI plus implement-spec's code review.)
argument-hint: "[product]"
disable-model-invocation: true
user-invocable: false
---

# /founder:verify

Rules: `${CLAUDE_PLUGIN_ROOT}/references/journey.md`. Find the knowledge folder and `services.json` with `node "${CLAUDE_PLUGIN_ROOT}/scripts/where.mjs"`. Gate: `build --product .`. Run in the product repo, with the services it needs (`session.mjs up`).

Raw output (screenshots, Lighthouse, logs, scanner JSON) goes in the repo's `.artifacts/<date>/`, which git ignores. Only the summaries in `audits/` are committed.

1. **Baseline and scanners, in one call:** `node "${CLAUDE_PLUGIN_ROOT}/scripts/verify.mjs" --dir .` runs the product's own `check`, `typecheck`, `build` and `audit` commands, the tests (counts and failures only), garbled text (a P2 per file, since users see them), gitleaks across the full history and Semgrep, and prints one summary; full logs stay in `.artifacts/<date>/verify/`. Read a log only for a failed step. Plus the end-to-end tests if the product has them. A step it couldn't run is named in the report.
2. **Scanners (free, no tokens):**
   - Semgrep runs inside `verify.mjs` (`.artifacts/<date>/verify/semgrep.json`), with the framework's set where there is one. Not installed: the gate installs it with the rest of the build setup (Python first, then Semgrep, about 2 minutes). Only if that install fails, say so and carry on without it.
   - **Who sees what** (products with a Supabase database): `supabase test db` runs `supabase/tests/access.test.sql`. Every table has row-level security on, signed-out visitors see no private rows, and no user sees another's. Any failure is a P1.
3. **Exploratory QA** (one `builder` with Playwright CLI, against `commands.url` with `commands.dev` running): the user stories at 1440×900 and 390×844, on seed data, including empty, slow, offline, bad input and the back button. Screenshots go to `.artifacts/<date>/qa/`; the summary is `audits/qa-<date>.md`.
   - **Keep it lean:** screenshots and short element lookups, never whole-page snapshots or DOM dumps in the conversation (save them to files if needed). A budget of about 40 browser actions; past it, write up what's covered and list the rest as not tested.
   - The main session waits for the QA report before moving on.
4. **Load** (when `architecture.md` sets a number of people at once or a speed): `npx --yes autocannon -c <that number, up to 500> -d 20 <commands.url>` on the busiest pages and API routes of a local production build. Report requests per second, the slowest 1% (p99) and errors against the target; over the target is a P2, errors under load a P1. The production setup will differ, so say this tests the code, not the hosting.
5. **Lighthouse** (web apps only) on a local production build, against the spec budgets: the reports to `.artifacts/<date>/lighthouse/`, the scores in the QA summary.
6. **Security** (one `architect`, which reads the heavy `security-audit` skill itself): Cloudflare's `security-audit` (quick) for the business logic the scanners can't see, `/security-review` on the changes since the last release, and the Semgrep findings, each confirmed or dismissed with a reason. Summary: `audits/security-<date>.md`, linked from `STATE.md`.
7. **Design:** Impeccable's `audit` on the changed screens.
8. **Dependencies:** the `audit` step of `verify.mjs`: no high or critical vulnerabilities. The MVP milestone is done, apart from `launch-blocker` tickets.
9. **File** one issue per real finding, `[P1]` to `[P3]`, as `type:bug` (with `risk:*` where it applies) or `type:idea`. A duplicate becomes a comment on the existing issue.
10. **Close:** refresh the index and the `deploy-ready` line in `STATE.md`, then commit the summaries in `audits/`, `STATE.md` and the index on this computer (`git add` those paths only; never `.artifacts/`). Pushing waits for "pause". Report results by area in plain words, and the count of serious problems (P1; it ships at 0). Next: fix the P1s, or say "**release it**" or "**showcase it**". Offer "**pause**".
