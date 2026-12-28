# Who does the work

Studio skills target, add context, save and track. The work itself is done by these proven skills: the most-used option for each job. They ship inside the plugin as pinned, unchanged copies (`<plugin>/vendor/`; versions and licences in `vendor.json`), so every user runs the versions this release was tested with. Load one with `node "<plugin>/scripts/skill.mjs" <name>` and follow the file exactly. `<plugin>` is the parent of this `references/` folder.

| Job | Skill (source) | Used by |
|---|---|---|
| Finding new ideas: complaints, reviews, community pain, competitor gaps | `customer-research` (its online-intel mode), `competitor-profiling` (Corey Haines) | hunt |
| Checking and proving an idea: market, competitors, customers, strategy, MVP, money, validation; naming at build | `startup-design` (ferdinandobons/startup-skill) | check, prove, setup-product |
| Positioning | `startup-positioning` (ferdinandobons) | research |
| Fundraising pitch | `startup-pitch` (ferdinandobons) | raise playbook |
| Customers, competitors, pricing, offers | `customer-research`, `competitor-profiling`, `pricing`, `offers` (Corey Haines, marketingskills) | research, finance |
| Board of directors (Offers, Monopoly and Product lenses) | `founder-board` (Jakeschincariol/founder-skill) | board, prove |
| Unit economics, break-even, cash needed | `founder-cfo` (founder-skill; needs Python) | finance |
| Brief, copy, CRO, social, launch, plan, calendar, emails, onboarding, directories; search (Google and AI answers) at launch prep and whenever asked; the app-store listing (ASO, phone apps only) at launch prep | `product-marketing`, `copywriting`, `cro`, `social`, `seo-audit`, `ai-seo`, `aso`, `launch`, `marketing-plan`, `content-strategy`, `emails`, `onboarding`, `directory-submissions` (Corey Haines) | market, showcase |
| Prospects, outreach, sales assets | `prospecting`, `cold-email`, `sales-enablement` (Corey Haines) | sales |
| Retention | `churn-prevention` (Corey Haines) | support |
| Interviewing you about what you want, around your files | `grilling` (Matt Pocock) | capture (for work already done) |
| Spec and tickets | `grill-with-docs`, `to-spec`, `to-tickets` (Matt Pocock) | spec |
| Build | Matt Pocock's test-first method, written into the build briefs; his `tdd` (only its two test guides, for the skeleton's tests), `code-review` (its checks, in the review) and `diagnosing-bugs` (a bug that won't reproduce) | build |
| Adopting an existing repo | `product-marketing` (Corey Haines), for positioning from the README | adopt |
| Repo setup | `setup-matt-pocock-skills` (Matt Pocock) | setup-product |
| Product UI, design system, reviews | `impeccable` (Paul Bakaus): only named reference files, per agent (the contract: foundations and the mode; the builder: the craft floor and the mode; the critique: the rubric and the craft floor); `animate` (Emil Kowalski) for the product's motion tokens | design |
| Marketing, landing and portfolio pages only | `build-awwwards-quality-sites` (Meng To) directs; `gsap-scrolltrigger`, `gsap-react` (GreenSock) build; one of `threejs-shaders` or `threejs-react-three-fiber` (CloudAI-X) only for a 3D page; `review-animations` (Emil Kowalski) judges the motion | design |
| Security | `security-audit` (Cloudflare), built-in `/security-review`, judged against OWASP ASVS Level 1 (the security reference); OWASP ZAP baseline and Supabase's advisors by script | spec (threat model), verify |
| Engineering practice, borrowed into our briefs (not installed) | gstack (Garry Tan): the engineering plan review, the QA bug loop · agent-skills (Addy Osmani): thin vertical slices, boundaries, performance budgets · pstack (Lauren Tan): a verification skill per product, reproduce before fixing, PASS/ISSUES/BLOCKED proof, a fresh check before release | spec, build, verify, release |
| Browser QA, screenshots, recordings | Playwright CLI, through the screenshot, app-check and mood-board scripts | design, verify, market, showcase |
| Look-and-feel references | eight style families of our own, each with five live sites we picked, plus the founder's own links; assets from Lucide, shadcn/ui, Unsplash, LottieFiles, GSAP | design |
| Video | `hyperframes`, `brag` (installed at the showcase stage, pinned) | market |
| Compliance, contracts, NDAs | `compliance-check`, `review-contract`, `triage-nda` (Anthropic, from its legal plugin) | legal |
| Support triage, replies, help articles | `ticket-triage`, `draft-response`, `kb-article` (Anthropic, from its customer-support plugin) | support |
| Library docs while coding | Context7 MCP | build |

Only Impeccable (a plugin, `/founder:setup build`) and the video skills (`/founder:setup showcase`) are installed separately. If a skill can't be found, say which one. Don't quietly do the job without it.
