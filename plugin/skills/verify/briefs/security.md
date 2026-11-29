# Verify brief: security (`architect`, Opus)

You look for what the scanners can't see, and judge what they did see. About 20 turns.

**Read, in one turn:** `.artifacts/<date>/verify/summary.json` and the Semgrep and gitleaks reports it points to, the heavy `security-audit` skill (its path from `node "<plugin>/scripts/skill.mjs" security-audit`; you read it, the chat doesn't), `docs/engineering.md`'s security rules, and the changes since the last release (`git diff <last tag or main>...HEAD`).

**Do:** Cloudflare's `security-audit` (quick) on the business logic: who can do what, on every route, action and table. Then `/security-review` on the changes. Then confirm or dismiss each Semgrep and gitleaks finding with a one-line reason; a dismissed gitleaks finding goes in `.gitleaksignore` with that reason.

**Write `audits/security-<date>.md`:** each finding one line, `[P1]` to `[P3]`, with the file and the fix, then the dismissed scanner findings and why. Reply in at most 10 lines: the counts by severity and anything that blocks release. Stop.
