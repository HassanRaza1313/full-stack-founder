---
name: support
description: Customer support and retention for a live product. Triage the support inbox into answers, bugs and ideas; draft replies you send; turn repeat questions into help articles; plan retention and win-back. Feeds /founder:listen.
argument-hint: "triage | reply | help-docs | retention   [product]"
disable-model-invocation: true
user-invocable: false
---

# /founder:support

Rules: `${CLAUDE_PLUGIN_ROOT}/references/journey.md`, `knowledge.md`. Gate: `graduate`. Customer names and messages stay in the inbox and the media folder; repo files hold patterns and counts.

| Item | Done by | Output |
|---|---|---|
| `triage` | Anthropic customer-support's `ticket-triage`, on the Gmail label `support/<name>`, in-app feedback (`feedback.mjs list`, emails only with `--emails` when a reply is due) and outside GitHub issues (as `/founder:listen` reads them), or pasted messages | Each message is sorted into answer, bug or idea. Bugs become `type:bug` issues; requests become evidence comments on ideas (or new `type:idea` drafts) |
| `reply` | `draft-response`, in the product's voice from `.agents/product-marketing.md` | Gmail drafts or text; the user sends them |
| `help-docs` | `kb-article`, from questions asked 3 or more times | Pages at `paths.help` (or a `docs/help/` folder), as a PR |
| `retention` | Corey Haines's `churn-prevention`, `onboarding` and `emails`, using activation and churn data from `/founder:listen` | `marketing/retention/<date>.md` and email drafts |

**Bugs are tried before they're filed** (in the product repo, with its verification skill): one `builder` maps each report to a screen with the skill's **Feature map**, tries the steps on seed data with `app-check.mjs` and Playwright, and marks it *reproduced* (with the steps and a screenshot), *not reproduced* (what it tried) or *needs details* (the one question to ask the sender). Reproduced bugs are filed with their steps; the others wait in the queue the weekly check-in shows, so several reports of one problem are seen together before anything is fixed.

Close with counts (answered, bugs, ideas), anything urgent, and the next step: usually "say **how are users reacting?**", so the evidence reaches the backlog.
