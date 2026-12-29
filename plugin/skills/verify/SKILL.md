---
name: verify
description: Release-candidate check, run locally. Exploratory QA in a real browser, Lighthouse, free security scanners (gitleaks, Semgrep, a who-sees-what test), security and dependency audits; every finding filed.
argument-hint: "[product]"
disable-model-invocation: true
user-invocable: false
---

# /founder:verify

Rules: `${CLAUDE_PLUGIN_ROOT}/references/journey.md`. Gate: `build --product .`. Run in the product repo with its services (`session.mjs up`). Scripts and agents check; this chat reads only their summaries. Briefs: `${CLAUDE_PLUGIN_ROOT}/skills/verify/briefs/`. Only `audits/` summaries are committed.

**Worth it?** `checkpoint.mjs verify --dir .`. `none`, and no "full check" asked: its `why` and time (`cost.full.say`), then **leave it for now** (recommended: `state.mjs set check-skipped=<date>`) or **do it anyway**. Else go on. `changes`: check the changes.

**Headless first:** `node "${CLAUDE_PLUGIN_ROOT}/scripts/verify-run.mjs" --dir .` (`--full` on "full check" or `full`) starts nothing: follow its `next`, then `--told`, in the background. It does steps 0–2 and 4 and replies once: say its `scope` and `why` in one line, then step 3 if it applies, and 5 on. No `claude` CLI: steps 0–4 here.
0. **Scope:** `verify-run.mjs scope --dir .`; scripts always run in full.
1. **Scripted checks, one call:** `node "${CLAUDE_PLUGIN_ROOT}/scripts/verify.mjs" --dir .`. Read only a failed step's log. Garbled text: a P2 per file; a high or critical dependency issue: P1.
2. **Who sees what** (Supabase): `pnpm exec supabase test db` runs `supabase/tests/access.test.sql`. Any failure is a P1.
3. **Load** (when `architecture.md` sets a number of people at once or a speed): `npx --yes autocannon@8.0.0 -c <that number, up to 500> -d 20 <commands.url>` on the busiest routes of a local production build. Over the target: P2; errors under load: P1. Say it tests the code, not hosting.
4. **QA and security, in parallel:** `builder` with `qa.md`, and `architect` with `security.md`, each told the scope (and base commit). Wait for both.
5. **File** every real finding in one call: write `.artifacts/<date>/findings.json` (`[{ title: "[P2] …", body, labels: ["type:bug", "risk:*"] }]`), then `node "${CLAUDE_PLUGIN_ROOT}/scripts/issues.mjs" file --repo <owner/repo> --findings <that file>`. No GitHub repo: skip it; say so.
6. **Save:** `node "${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs" set "deploy-ready=<one line>" "security=<date>: P1 <n> · P2 <n> · ZAP <ran or why not>" "next=say: <0 P1s: put it online (first time) or release it (once live); else fix the P1s>" --commit "Verify <date>" --add <the summaries in audits/>`. Pushing waits for "pause".
7. **Done check:** `node "${CLAUDE_PLUGIN_ROOT}/scripts/done.mjs" verify --dir .`. Do what it lists; rerun.
8. **Fix P1s now, on the founder's yes**: each by the type of agent that wrote the code, with `${CLAUDE_PLUGIN_ROOT}/skills/build/briefs/ticket.md` and the finding as its packet. Then `verify.mjs --only test` and that finding's QA steps (or the same break-in), once; then step 6 again with the number still open.
9. **Close:** results by area, plain words, each check by what it looks for, never its tool's name; how many serious problems (never "P1"); a proven hole as what was done. No attack scan (no Docker): offer it once (free); on yes, setup `doctor.mjs --only docker`, then `verify.mjs --only zap`. A decision for them goes last, alone, with your pick. Else one next step: fix P1s, "**put it online**" (first time) or "**release it**"; or "**pause**".
