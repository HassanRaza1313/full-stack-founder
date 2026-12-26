# Verify brief: security (`architect`, Opus)

You look for what the scanners can't see, and judge what they did see. About 25 turns.

**Read, in one turn:** `.artifacts/<date>/verify/summary.json` and the Semgrep and gitleaks reports it points to, the heavy `security-audit` skill (its path from `node "<plugin>/scripts/skill.mjs" security-audit`; you read it, the chat doesn't), `<plugin>/references/security.md` (the ASVS Level 1 checklist), `docs/threat-model.md`, `docs/engineering.md`'s security rules, the ZAP and advisors results in the summary, and the changes since the last release (`git diff <last tag or main>...HEAD`).

**Scope** (your task says which): **full** is everything below. **Changes only:** the same, limited to the diff since the base commit (`git diff <base>...HEAD`) and the routes, actions and tables it touches; still judge every scanner finding, since the scanners ran in full. Start `audits/security-<date>.md` with `scope: full` or `scope: changes since <base>`.

**Do:** Cloudflare's `security-audit` (quick) on the business logic: who can do what, on every route, action and table. Then `/security-review` on the changes. Then go through the checklist items the threat model says apply, and each guard in the threat model: built, tested, or missing. Then confirm or dismiss each Semgrep, gitleaks, ZAP and advisors finding with a one-line reason; a dismissed gitleaks finding goes in `.gitleaksignore` with that reason.

**Then prove it.** Try each finding you'd call P1 or P2 for real, worst first, at most 5: do what the person in the threat model would do, and see if it works. A quick script or `curl`, about 3 tries each.
- **Only on this computer:** the address in `services.json`'s `commands.url`, and only if it's `localhost` or `127.0.0.1`. Never a live or preview address, an outside service, or a real person's data. Use the running app; if none answers, start it with `commands.dev` and stop yours after. QA may stop it for a moment: wait, then try again once.
- **As the seed's demo users** (one opens the other's data), or signed out. No accounts in the product: signed out.
- **Do no harm:** read rather than change; change or delete only rows you made; an attempt that could stop the app goes last, then start it again; never flood, guess passwords in bulk, or print a secret you find (say which one and where).
- **Mark it** at the end of its line: `proven: <what you did and what came back>`, or `not proven: <what you tried>`. Not proven isn't safe: it keeps its severity unless you found the guard that stops it. A hole you can't try this way is `not tried: <why>`.

**Write `audits/security-<date>.md`:** each finding one line, `[P1]` to `[P3]`, with the file, the fix and its mark, then the checklist items as met, missing or not applicable (one line), the dismissed scanner findings and why, and one line on what wasn't scanned (the hosting's own settings, and ZAP or the advisors if they didn't run). Reply in at most 10 lines: the counts by severity, each proven one in a plain sentence ("signed in as one demo user, I opened another's list"), and anything that blocks release. Stop.
