# Stage contracts

What each stage reads and writes. A stage only relies on the files listed here, so any expert skill behind it can be swapped without touching the others. `F` is the idea's folder (`<workspace>/ideas/<slug>/`) or, once built, the product's knowledge folder (`product/`).

| Stage | Reads | Writes (the contract) | Done when |
|---|---|---|---|
| **Inventory** (`inventory.mjs`) | the folders given, `F` | JSON only: what's there, each stage done, partial or missing | — |
| **Capture** | what they brought, the inventory | `F/00-intake/brief.md` (with `confirmed: <date>`), `00-intake/existing-ideas/`, and for code `00-intake/plan-vs-code.md` | the brief is confirmed |
| **Check** | the brief, plan-vs-code | `F/01-discovery/raw/*.md`, `research-synthesis.md`, `case-for.md`, `case-against.md`, `00-intake/brainstorm.md`, `01-discovery/version-2.md` (a stronger version, or "yours is the strongest"), `01-discovery/money-check.md` (`money.mjs`), **`F/verdict.md`** (`stage: checked`, `light`) | `verdict.md` passes `stage.mjs --lint` |
| **Prove** | the brief, the verdict, the research | more `01-discovery/raw/`, `06-validation/` (recruiting, interview notes), startup-design's strategy, first-version and money files, the scorecard, `decisions/<date>-board.md`, **`F/verdict.md`** (`stage: proven`, `score: n/10`) | the founder decides |
| **The plan** | the brief, the verdict, the board, Prove's strategy, first-version and money files | **`F/plan.md`** (`references/plan.md`: who, problem, why it wins, first version, price, risks, untested, changed from your idea; `approved:`), `product/plan.md` once built | `done.mjs plan` passes |
| **Sales rubric** | the ICP, the prospecting, offers and cold-email skills | `sales/icp/<date>.md`, **`sales/icp/rubric.md`** (bullets plus a `json` block: signals, disqualifiers, tiers, cadence, daily cap) | the founder approves it |
| **Pipeline** (`pipeline.mjs`) | the rubric, any leads CSV | `<media>/<Name>/Sales/pipeline.csv` (names stay out of git); `sales/pipeline/<date>.md` from `stats` | — |
| **Architecture** | the brief, `plan.md`, plan-vs-code | **`F/04-product/architecture.md`** (`stack: template|custom`, `parts:` the template parts it uses, the parts with their need, test and production versions and costs, scale targets) | the founder picks a setup |
| **Set up the product** | the idea folder, `architecture.md` | the private repo (the template, or the studio files plus the chosen stack); the research moved to `product/`; `product/services.json`; the product's verification skill `.claude/skills/verify-app/SKILL.md` (`verify-skill.mjs`) | the repo exists |
| **Spec** | the brief, `plan.md`, `architecture.md`, `docs/engineering.md` | a spec issue labelled `approved` (with boundaries and performance budgets), **`docs/threat-model.md`**, tickets as thin vertical slices with `complexity:*` and `risk:*`; ADR-0008 | the spec is approved |
| **Design** | the spec, `plan.md`, the brand | `.artifacts/design/references.json`, the mood board and **`references.md`** (the founder's reactions), `directions.md` (each on the key screen), then **`DESIGN.md`** (`## Tokens`, `## Components`, `## Screens`, at most two pages) and the theme, then the components and pages, then `.artifacts/design/critique.md` ending `Applied: …` | `done.mjs design` passes |
| **Build** | the approved spec, `DESIGN.md`, `docs/engineering.md` | the context pack, the skeleton (data, types, API signatures, domain rules, every ticket's tests), one packet per ticket; `.artifacts/build/plan-review.md`; **proof per ticket** in `.artifacts/build/evidence/<n>.md` (`status: PASS`); the verification skill's key flows; one pull request; new tables in `supabase/tests/access.test.sql`; `.artifacts/build/review.md` | `done.mjs build` passes and the founder merges it |
| **Verify** | the code, `services.json`, the verification skill, `docs/threat-model.md` | **`audits/qa-<date>.md`**, **`audits/security-<date>.md`** (against ASVS Level 1, `references/security.md`), issues per finding; ZAP and Supabase advisors in `verify.mjs`'s summary; raw output in `.artifacts/` (not committed) | `done.mjs verify` passes, 0 serious problems (P1) |
| **Deploy** (first time) | ADR-0008, `architecture.md`, `.env.example`, the newest verify | ADR-0008 `Status: accepted`, `docs/runbook.md`, `STATE.md` links and `ship=` (`deploy.mjs check`, `smoke`) | `deploy.mjs smoke` passes |
| **Release** | the newest verify, the verification skill | a fresh agent's `audits/release-<version>.md` (PASS), the changelog, the tag | PASS |
| **Brand** | the brief, verdict, strategy, competitors' research | the picked items: `.agents/product-marketing.md`, `03-brand/naming.md`, `brand/colours.md`, `brand/type.md`, `brand/guidelines.md`, logo files in `paths.public` and the media folder's `Brand/`; **`brand/kit.html`** (`brandkit.mjs`) | the founder picks each item |
| **Positioning** (market) | the brief, verdict, research, changelog | `.agents/product-marketing.md` | — |
| **Content** (market) | `plan.md`, positioning, the brand | the words in `marketing/<item>/`, pictures in the media folder's `Marketing/`, each piece in **`marketing/library.json`** (`content.mjs`) | the founder posts |
| **Showcase** | verify's summaries, positioning | the case study in the site repo, `showcase/posts.md`, media in the media folder | the founder posts |

**Size limits:** a contract is read by every step after it, so it stays short: `DESIGN.md`'s contract at most two pages; a ticket packet (`.artifacts/build/tickets/<n>.md`: what to do, the files, the interfaces to use, its tests, its part of `DESIGN.md`) one page; the context pack (`context-pack.mjs`) about 100 lines; an agent's report at most 10 lines (15 for `architect`); `plan.md` two pages; `docs/threat-model.md` one page; `plan-review.md` one page.

**Rules:**
- A stage never reads another stage's raw files when the contract file has what it needs. `verdict.md`'s header is the machine-readable result: `stage`, `light`, `score`, `call`, `date`.
- Swapping an expert skill means its stage still writes the files in **Writes**, with the same names and headers.
- Anything with names or contacts is written to the media folder, never a repo.
- **Departments:** each stage that changes one updates its line under `STATE.md`'s `## Departments` (`state.mjs set design=…`), so the CEO reads one page, not every department's files.
