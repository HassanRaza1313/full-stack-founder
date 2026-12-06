# What a run costs

Tokens per command, including its subagents. **Measured** values count every token processed, including cached re-reads (which count far less toward usage limits), from the session logs of real runs; everything else is an estimate until a run measures it. Plan limits vary and change, so show tokens and time, never a share of the user's limit.

Every agent costs tokens just to start: 6–12k for the plugin's agents, which carry only the tools they use (builder 36k → 12k in 0.4.2), and 35–50k for a general agent with every tool and the user's connectors (measured first turns, 2026-11-26). Flows use as few as they can. Connectors the user doesn't need for a session (mail, calendar, docs) add to every agent's start.

| Command | About | Basis |
|---|---|---|
| Keep it (trial idea into a new workspace) | 1.5M | measured: 1.45M, 2.7 min (0.8.0, 2026-11-29) |
| `/founder:capture` | 0.1–0.5M | estimate: a few questions for an idea; reading documents and code, and the plan-versus-code map, for work already done |
| `/founder:check` | 1.2M–1.8M | measured 0.9.0 with the stronger version: 1.78M, 6.4 min, $2.44 (sandbox, 8 agents, 2026-11-29). 0.8.0: 1.59M, 6 min, $2.28 from the front door on a brand-new computer (2026-11-29; 7 agents). Earlier: 1.16M, 7 min, $1.98 (sandbox, fresh chat, 2026-11-26; 4 researchers, 3 analysts; the chat itself 669k over 12 turns). Late in a long chat it costs more: 2.85M for Pitch Market's quick read |
| `/founder:research <one topic>` | 0.8M | measured: 766k, 5 min (competitors, 53 sources; two researchers, one analyst) |
| `/founder:board` | 1.2M | measured: 1.19M, 2.5 min (three lens members, plus the CFO and customer seats) |
| `/founder:hunt` | 1.2M | measured: 1.18M, 8 min (real-time fraud, 2026-11-24; two researchers, one analyst). Was about 4M before 0.3 |
| `/founder:adopt` | 1.3M | measured: 1.22M, 3.3 min (0.8.0, 2026-11-29), 1.27M and 1.42M, 4 min (a small vibe-coded app, full onboarding: intake, brief, plan, idea review, install and tests). Registering only: 539k (slugify) |
| `/founder:prove` | 4M | measured 0.9.0 testing two versions: 4.04M, 20 min, $5.83 (11 agents, simulated panel, 2026-11-29). Before: 3.82M, 16 min, $5.60, start to verdict (sandbox, 2026-11-27; 11 agents, the board's three members about 40k each; the chat itself 1.45M over 22 turns). Your own conversations sit in the middle; a refine round adds about 1M |
| The plan (end of Prove) | 0.2M | estimate: one architect writing `plan.md` from Prove's files; it saves reading those files at every later step |
| `/founder:discover <product>#<n>` | small 0 · medium 0.2M · big 0.8M | estimate: sized feature review (no review, one Sonnet agent, or a lighter Check) |
| `/founder:finance <one mode>` | 0.6M | measured: 559k, 3.5 min (costs, with live price pages) |
| `/founder:sales icp` · `prospects` · `outreach` | 1.2M · 0.5M · 300k | measured icp with the rubric: 1.24M, 6 min (0.8.0; one architect writes and tests the rubric; was 251k without it); the others are estimates |
| Architecture ("choose how it's built") | 0.4–0.5M | measured 0.9.0: 419k, 2 min, comparing three setups with live prices; 473k, 1.7 min, "pick for me" on existing code |
| Product setup, custom stack | 3M | measured 0.9.0: 2.98M, 17 min, $1.79: name, repo, a web app, phone app and video relay scaffolded, 16 tests passing |
| Brand checklist (to the colours) | 0.9M | measured 0.9.0: 901k, 2.7 min (checklist, positioning, colours with a preview) |
| `/founder:spec` | 0.6–0.7M | measured: 576k, 3 min (0.8.0); 710k, 3 min (MVP, to the approval stop) |
| `/founder:design` | 3–4M | measured 0.10, the whole stage on its own: 3.6M, 15 min, $3.13: main chat 0.4M; directions with the contract 1.0M, screens 0.8M, critique 0.5M, fixes 1.1M; 13 of 13 critique items fixed (2026-12-01). Before the cuts: 6.0M, 26 min. Earlier: 954k, 3.4 min (0.8.0); 782k, 2.5 min (shape, to the first direction) |
| Look and feel (design step 0) | 0.3M | estimate: one researcher finding sites; the mood board, screenshots and specimens are by script |
| Build stage, end to end | 12–16M | measured 0.10 with every step enforced (design critique and fixes, template trim, browser tests, review fixes, findings filed): 15.7M, 57 min, $11.50: main chat 3.8M; setup and spec 1.7M; design 2.7M; build 6.5M; verify agents 1.3M; 78 unit and 6 browser tests, 0 serious problems (2026-12-01). On a Pro plan, expect it to span more than one 5-hour window. An earlier 0.10 run that skipped the critique and trim: 10.7M, 56 min, $9.17: main chat 3.6M; agents 7.3M (how it's built 0.1M, spec 0.9M, design contract 1.0M, skeleton and tests 1.6M, screens 1.9M, review 0.7M, QA 1.0M, security 0.3M), 95 tests, 0 serious problems (2026-11-30). Before, 0.8.0: 14.9M, 53 min, $8.21 for product setup, spec, design, a 2-ticket build with code review, and verify, in one chat (2026-11-29). The agents were 10.4M of it (a single design agent on Opus 5.5M), the main chat 4.7M; 74% ran on Opus. 0.9.1 splits it into four chats on Sonnet (audit: `2026-11-29-build-token-audit.md` in the studio workspace). The agent's own estimate was 2.5–3M: trust the measurement |
| `/founder:build` | 5–7M | measured 0.10, the build stage alone on a designed one-feature app: 6.9M, 30 min, $5.84: main chat 0.8M; Opus skeleton (core code and every ticket's tests) 2.6M; 4 Sonnet packets 2.0M; Opus review 0.7M; fixes 0.8M; 72 unit and 15 browser tests (2026-12-01) |
| `/founder:verify` | 1.5–3M | measured 0.10 on Rota Meals: 1.65M, 4 min, $1.36 on the newly built version (2026-12-01); 2.9M, 9.5 min, $1.70 on the earlier one: main chat 1.15M (its context 46k → 60k), browser QA 1.16M, security 0.62M (2026-12-01). Earlier, 0.8.0: 4.6M, 7 min, $2.86 in a fresh chat on Rota Meals (all checks incl. Semgrep, Lighthouse, browser QA at two sizes; 2 agents); 4.85M, 17 min, $3.22 on the freshly built Rota Meals (all checks incl. Semgrep, Lighthouse, browser QA at two sizes; 3 agents); 678k, 3.5 min on a tiny app with no database; 2.29M, 5 min on a tiny app before; 22M, 33 min on a real one (archie-rag) before 0.4 capped the browser QA, which alone took 14M re-reading page snapshots. Re-measure on the next real run |
| Release, fresh check | 0.5M | estimate: one new architect re-running the checks and key flows on the release commit |
| First deploy | 0.5–1M | estimate: guided steps with the founder; the checks are by script (`deploy.mjs`) |
| `/founder:market` (per piece) | 0.7–0.9M | measured: 677k, 2.5 min (0.8.0); 941k, 3.5 min (a post in four versions, plus the marketing brief it had to write first) |
| `/founder:showcase` | 0.3M to the readiness stop | measured: 297k; a full showcase is several pieces at the market rate |
| `/founder:legal trademark` | 0.6M | measured: 569k, 2 min |
| `/founder:listen` · `/founder:support` | 400–600k · 400k | measured: 609k, 1.7 min (0.9.0, with outside GitHub issues), 380k; support 406k (no live sources connected) |
| `/founder:ceo` brief · `/founder:portfolio` | 85k · 230k | measured: 84k, 30 s; 228k, 50 s |
| `/founder:idea` · `ask` · `next` · `pause` · `resume` · `run list` | 150–370k | measured: 223k, 178k, 227k, 367k, 216k, 136k |
| `/founder:setup check` | 85–140k | measured: 141k, 1.5 min (0.8.0, all four stages); 84k, 30 s |
| Any other command | 100–300k | measured range of the small commands |

Measured on 2026-11-24 in a sandbox smoke run of every flow (`tests/smoke.mjs`), counting cached re-reads, which make up most of each figure and count far less toward usage limits. Rows still marked **estimate** get replaced with a measurement from `runs.md` as runs happen.

**Before a playbook runs** (`/founder:run`, `/founder:ceo`): add up the steps that won't be skipped, and say it in one line, with the cheapest useful stopping point:
`About 700k tokens and 1–3 hours (300k measured, the rest estimated). Stopping after step 1 costs about 80k.`
If `runs.md` holds past runs of this playbook with token counts, use their median instead, and say so.

**Over 1M tokens:** ask once before starting: run it all, or stop at the first **Stop:**.

**After each step,** add the tokens its subagents reported to the step's line in `runs.md` (`· 94k tokens`), so estimates turn into measurements.
