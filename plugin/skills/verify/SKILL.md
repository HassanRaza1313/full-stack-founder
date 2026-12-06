---
name: verify
description: Release-candidate check, run locally. Exploratory QA in a real browser, Lighthouse, free security scanners (gitleaks, Semgrep, a who-sees-what test), security and dependency audits; every finding filed. (Per-PR checks are CI plus implement-spec's code review.)
argument-hint: "[product]"
disable-model-invocation: true
user-invocable: false
---

# /founder:verify

Rules: `${CLAUDE_PLUGIN_ROOT}/references/journey.md`. Gate: `build --product .`. Run in the product repo, with the services it needs (`session.mjs up`). This chat orchestrates: scripts and agents do the checking, and it reads only their summaries. Briefs: `${CLAUDE_PLUGIN_ROOT}/skills/verify/briefs/`. Raw output stays in `.artifacts/<date>/` (git ignores it); only the summaries in `audits/` are committed.

0. **Scope,** said in one line. **Full:** first verify or deploy; changes touching sign-in, payments, user data, migrations, secrets or access rules; last full one over 30 days or 5 releases old; or "full check". Else **changes only**, from the commit of the last `scope: full` security audit. Scripts always run in full; scope narrows QA and security.
1. **Every scripted check, one call:** `node "${CLAUDE_PLUGIN_ROOT}/scripts/verify.mjs" --dir .` (lint, types, build, tests, garbled text, gitleaks, Semgrep, the dependency audit). Read a log only for a failed step. Garbled text is a P2 per file; a high or critical dependency issue is a P1.
2. **Who sees what** (products with a Supabase database): `supabase test db` runs `supabase/tests/access.test.sql`. Any failure is a P1.
3. **Load** (when `architecture.md` sets a number of people at once or a speed): `npx --yes autocannon -c <that number, up to 500> -d 20 <commands.url>` on the busiest pages and routes of a local production build. Over the target is a P2, errors under load a P1. It tests the code, not the hosting: say so.
4. **QA and security, in parallel:** `builder` with `qa.md`, and `architect` with `security.md`, each told the scope and, for changes only, the base commit. Wait for both.
5. **File** every real finding in one call: write them to `.artifacts/<date>/findings.json` (`[{ title: "[P2] …", body, labels: ["type:bug", "risk:*"] }]`), then `node "${CLAUDE_PLUGIN_ROOT}/scripts/issues.mjs" file --repo <owner/repo> --findings <that file>`. Without a GitHub repo, skip this and say so.
6. **Save:** `node "${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs" set "deploy-ready=<one line>" "security=<date>: P1 <n> · P2 <n> · ZAP <ran or why not>" "next=say: <with 0 P1s: put it online, the first time; release it, once it's live. Fix the P1s otherwise>" --commit "Verify <date>" --add <the summaries in audits/>`. Pushing waits for "pause".
7. **Done check:** `node "${CLAUDE_PLUGIN_ROOT}/scripts/done.mjs" verify --dir .`. Do whatever it lists, then run it again.
8. **Fix the P1s now, if the founder says so** (gstack's QA loop): for each, one agent of the type that wrote the code, with `${CLAUDE_PLUGIN_ROOT}/skills/build/briefs/ticket.md` and the finding as its packet. It reproduces it first, fixes it, and proves it with the same steps. Then `verify.mjs --only test` and the QA steps for that finding, once.
9. **Close:** Report results by area in plain words, and the count of serious problems (P1; it ships at 0). Next: fix the P1s, or say "**put it online**" (the first time), "**release it**" or "**showcase it**". Offer "**pause**".
