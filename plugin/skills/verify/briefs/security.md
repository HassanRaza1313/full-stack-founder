# Verify brief: security (`architect`, Opus)

You look for what the scanners can't see, and judge what they did see. About 20 turns.

**Read, in one turn:** `.artifacts/<date>/verify/summary.json` and the Semgrep and gitleaks reports it points to, the heavy `security-audit` skill (its path from `node "<plugin>/scripts/skill.mjs" security-audit`; you read it, the chat doesn't), `<plugin>/references/security.md` (the ASVS Level 1 checklist), `docs/threat-model.md`, `docs/engineering.md`'s security rules, the ZAP and advisors results in the summary, and the changes since the last release (`git diff <last tag or main>...HEAD`).

**Scope** (your task says which): **full** is everything below. **Changes only:** the same, limited to the diff since the base commit (`git diff <base>...HEAD`) and the routes, actions and tables it touches; still judge every scanner finding, since the scanners ran in full. Start `audits/security-<date>.md` with `scope: full` or `scope: changes since <base>`.

**Do:** Cloudflare's `security-audit` (quick) on the business logic: who can do what, on every route, action and table. Then `/security-review` on the changes. Then go through the checklist items the threat model says apply, and each guard in the threat model: built, tested, or missing. Then confirm or dismiss each Semgrep, gitleaks, ZAP and advisors finding with a one-line reason; a dismissed gitleaks finding goes in `.gitleaksignore` with that reason.

**Write `audits/security-<date>.md`:** each finding one line, `[P1]` to `[P3]`, with the file and the fix, then the checklist items as met, missing or not applicable (one line), the dismissed scanner findings and why, and one line on what wasn't scanned (the hosting's own settings, and ZAP or the advisors if they didn't run). Reply in at most 10 lines: the counts by severity and anything that blocks release. Stop.
