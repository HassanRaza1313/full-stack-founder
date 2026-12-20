# What a run costs

**What the founder hears:** the time, and their real usage (`journey.md`, **Costs**). Never the tokens or dollars below: a plan isn't charged per job, and a new job's size can't be known in advance. They're here to plan with: which step is heavy, and what's large.

**Large** (3M tokens or more: Prove, Build, a custom setup) can fill much of a Pro plan's 5-hour limit: say so, and ask once before starting: run it all, or stop at the first **Stop:**. "Run it all" still stops for a product's first build: the build card's notice (time, agents running commands) and its **go** (E1, C6).

**Measured** values count every token processed, including cached re-reads (which count far less toward usage limits), from the session logs of real runs; everything else is an estimate until a run measures it.

Every agent costs tokens just to start: 6–12k for the plugin's agents, which carry only the tools they use, and 35–50k for a general agent with every tool and the user's connectors. Flows use as few as they can. Connectors the user doesn't need for a session (mail, calendar, docs) add to every agent's start.

| Command | About | Basis |
|---|---|---|
| Keep it (trial idea into a new workspace) | 1.5M | measured: 1.45M, 2.7 min |
| `/founder:capture` | 0.1–0.5M | estimate: a few questions for an idea; reading documents and code, and the plan-versus-code map, for work already done |
| `/founder:check` | 1.8–2.3M | measured 2026-12-06: 2.31M, 6 min, $2.60 (8 agents, with the stronger version and the money check). Late in a long chat it costs more |
| `/founder:research <one topic>` | 0.8M | measured: 766k, 5 min (competitors, 53 sources; two researchers, one analyst) |
| `/founder:board` | 1.2M | measured: 1.19M, 2.5 min (three lens members, plus the CFO and customer seats) |
| `/founder:hunt` | 1.2M | measured 2026-12-06: 1.14M, 7 min, with the scan across fields first ("anywhere"; 4 agents) |
| `/founder:adopt` | 1.5M | measured 2026-12-06: 1.47M, 3 min (a small app, full onboarding: intake, brief, plan, idea review, install and tests) |
| `/founder:prove` | 6.5–8M | measured 2026-12-06 testing two versions with a refine round, to the approved plan: 7.9M, 27 min (13 agents, simulated panel); 6.6M with Sonnet writing the synthesis and the money. Your own conversations sit in the middle |
| The plan (end of Prove) | 0.2M | estimate: one architect writing `plan.md` from Prove's files; it saves reading those files at every later step |
| `/founder:discover <product>#<n>` | small 0 · medium 0.2M · big 0.8M | estimate: sized feature review (no review, one Sonnet agent, or a lighter Check) |
| `/founder:finance <one mode>` | 0.6M | measured: 559k, 3.5 min (costs, with live price pages) |
| `/founder:sales icp` · `prospects` · `outreach` | 1.2M · 0.5M · 300k | measured icp with the rubric: 1.24M, 6 min (one architect writes and tests the rubric); the others are estimates |
| Architecture ("choose how it's built") | 0.4–0.5M | measured: 419k, 2 min, comparing three setups with live prices; 473k, 1.7 min, "pick for me" on existing code |
| Product setup, custom stack | 3M | measured: 2.98M, 17 min, $1.79: name, repo, a web app, phone app and video relay scaffolded, 16 tests passing |
| Brand checklist (to colours and type, with the kit) | 1.6M | measured 2026-12-07: 1.64M, 4.5 min (checklist, positioning, voice, colours, type, the kit page) |
| `/founder:spec` | 0.6–0.7M | measured: 576k and 710k, 3 min (MVP, to the approval stop) |
| `/founder:design` | 2–3M | say "about 20 minutes": measured 2026-12-12 at 18.6 and 17.6 min, $3.02 and $2.72, with the family-and-reference flow. The split is an estimate: main chat 0.3M; the contract about 0.2M; screens about 1M; critique 0.5M; fixes about 0.7M |
| Look and feel (design steps 0–1) | 0–0.1M | estimate: the family sheet and the three references are by script; a researcher only for a look no family covers |
| Build stage, end to end | 12–16M | measured with every step enforced (design critique and fixes, template trim, browser tests, review fixes, findings filed): 15.7M, 57 min, $11.50: main chat 3.8M; setup and spec 1.7M; design 2.7M; build 6.5M; verify agents 1.3M; 78 unit and 6 browser tests, 0 serious problems. On a Pro plan, expect it to span more than one 5-hour window. The agent's own estimate was 2.5–3M: trust the measurement |
| `/founder:build` | 5–7M | measured, the build stage alone on a designed one-feature app: 6.9M, 30 min, $5.84: main chat 0.8M; Opus skeleton (core code and every ticket's tests) 2.6M; 4 Sonnet packets 2.0M; Opus review 0.7M; fixes 0.8M; 72 unit and 15 browser tests. With the build runner, a two-ticket feature with a risky path (an extra attack review and a mutation sample, through the pull request and CI): $5.77, 28 min (Opus $5.33 for 9 agents, Sonnet $0.44 for 3), 148 unit and 68 browser tests |
| `/founder:verify` | 1.5–2.5M | measured 2026-12-07 on a one-page app: 2.32M, 8 min (browser QA at two sizes, Semgrep, Lighthouse, the security review; 2 agents) |
| Release, fresh check | 0.5M | estimate: one new architect re-running the checks and key flows on the release commit |
| First deploy | 0.5–1M | the readiness check, measured 2026-12-07: 0.3M, 1 min; the guided steps with the founder are an estimate |
| `/founder:market` (per piece) | 0.7–1M | measured 2026-12-07: 0.97M, 3 min (a LinkedIn post with its picture, added to the content library) |
| `/founder:showcase` | 0.3M to the readiness stop | measured: 297k; a full showcase is several pieces at the market rate |
| `/founder:legal trademark` | 0.6M | measured: 569k, 2 min |
| `/founder:listen` · `/founder:support` | 400–600k · 400k | measured: 609k, 1.7 min (with outside GitHub issues), 380k; support 406k (no live sources connected) |
| `/founder:ceo` brief · `/founder:portfolio` | 85k · 230k | measured: 84k, 30 s; 228k, 50 s |
| `/founder:idea` · `ask` · `next` · `pause` · `resume` · `run list` | 150–370k | measured: 223k, 178k, 227k, 367k, 216k, 136k |
| `/founder:setup check` | 85–140k | measured: 141k, 1.5 min (all four stages); 84k, 30 s |
| Any other command | 100–300k | measured range of the small commands |

Measured in sandbox smoke runs of the flows (the repo's `tests/smoke.mjs`), counting cached re-reads, which make up most of each figure and count far less toward usage limits. Rows still marked **estimate** get replaced with a measurement from `runs.md` as runs happen.

**Before a playbook runs** (`/founder:run`, `/founder:ceo`): add up the time of the steps that won't be skipped, and say it in one line, with the cheapest useful stopping point:
`About 1–3 hours in all. Stopping after step 1 takes about 10 minutes. You've used 18% of your 5-hour limit so far.`
If `runs.md` holds past runs of this playbook, use their times instead, and say so.

**After each step,** add the tokens its subagents reported to the step's line in `runs.md` (`· 94k tokens`), so estimates turn into measurements.
