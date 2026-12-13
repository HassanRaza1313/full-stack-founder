---
name: verify
description: Release-candidate check, run locally. Exploratory QA in a real browser, Lighthouse, free security scanners (gitleaks, Semgrep, a who-sees-what test), security and dependency audits; every finding filed. (Per-PR checks are CI plus implement-spec's code review.)
argument-hint: "[product]"
disable-model-invocation: true
user-invocable: false
---

# /founder:verify

Rules: `${CLAUDE_PLUGIN_ROOT}/references/journey.md`. Gate: `build --product .`. Run in the product repo, with the services it needs (`session.mjs up`). Scripts and agents check; this chat reads only their summaries. Briefs: `${CLAUDE_PLUGIN_ROOT}/skills/verify/briefs/`. Raw output stays in `.artifacts/<date>/`; only `audits/` summaries are committed.

**Headless first:** `node "${CLAUDE_PLUGIN_ROOT}/scripts/verify-run.mjs" --dir .` (`--full` if they said "full check"), in the background, does steps 0–2 and 4 and replies once (JSON): say its `scope` and `why` in one line, then do step 3 if it applies, and 5 on. No `claude` CLI: steps 0–4 here.
0. **Scope,** in one line: `verify-run.mjs scope --dir .` (full or changes only, from its `base`). Scripts always run in full; scope narrows QA and security.
1. **Every scripted check, one call:** `node "${CLAUDE_PLUGIN_ROOT}/scripts/verify.mjs" --dir .` (every check and scanner). Read a log only for a failed step. Garbled text is a P2 per file; a high or critical dependency issue is a P1.
2. **Who sees what** (products with a Supabase database): `pnpm exec supabase test db` runs `supabase/tests/access.test.sql`. Any failure is a P1.
3. **Load** (when `architecture.md` sets a number of people at once or a speed): `npx --yes autocannon -c <that number, up to 500> -d 20 <commands.url>` on the busiest pages and routes of a local production build. Over the target is a P2, errors under load a P1. It tests the code, not the hosting: say so.
4. **QA and security, in parallel:** `builder` with `qa.md`, and `architect` with `security.md`, each told the scope and, for changes only, the base commit. Wait for both.
5. **File** every real finding in one call: write them to `.artifacts/<date>/findings.json` (`[{ title: "[P2] …", body, labels: ["type:bug", "risk:*"] }]`), then `node "${CLAUDE_PLUGIN_ROOT}/scripts/issues.mjs" file --repo <owner/repo> --findings <that file>`. No GitHub repo: skip it, and say so.
6. **Save:** `node "${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs" set "deploy-ready=<one line>" "security=<date>: P1 <n> · P2 <n> · ZAP <ran or why not>" "next=say: <with 0 P1s: put it online, the first time; release it, once it's live. Fix the P1s otherwise>" --commit "Verify <date>" --add <the summaries in audits/>`. Pushing waits for "pause".
7. **Done check:** `node "${CLAUDE_PLUGIN_ROOT}/scripts/done.mjs" verify --dir .`. Do whatever it lists, then run it again.
8. **Fix the P1s now, if the founder says so**: for each, one agent of the type that wrote the code, with `${CLAUDE_PLUGIN_ROOT}/skills/build/briefs/ticket.md` and the finding as its packet. It reproduces, fixes and proves it with the same steps. Then `verify.mjs --only test` and the QA steps for that finding, once.
9. **Close:** results by area, in plain words, and the count of serious problems (P1; it ships at 0). No attack scan (no Docker): offer it once (free); on yes, setup `doctor.mjs --only docker`, then `verify.mjs --only zap`. Next: fix P1s, or say "**put it online**" (the first time), "**release it**" or "**showcase it**". Offer "**pause**".
