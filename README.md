<p align="center"><img src="plugin/.claude-plugin/icon.png" width="120" alt="Full Stack Founder"></p>

# Full Stack Founder

### A team of specialists, taking every idea from your mind to your customer's hands.

**Your one-person product agency, inside Claude Code.**

You can build it. Full Stack Founder runs the other half of a startup: research, pricing, design, marketing and selling, all from one command. Each job goes to the specialist skill builders already trust, and it adds about 1,800 tokens to a session.

```
/plugin marketplace add https://github.com/HassanRaza1313/full-stack-founder.git
/plugin install founder@full-stack-founder
/founder:ceo
```

Then describe what you are bringing: an idea, notes, a folder of code, a GitHub link, or any combination.

---

## What it provides

- **One command for the whole company.** Research, product, design, engineering, marketing, sales, support and legal, each handled by an established specialist skill.
- **An independent assessment before you invest.** The case for and the case against are written separately, with a rough money check ("Can it pay?"), followed by a 🟢 🟡 🔴 verdict with sources. The decision remains yours.
- **One product plan.** Proving an idea ends in two pages you approve: who it's for, why it wins, the first version, the price and the risks. Every later step works from it.
- **An architecture fitted to the product.** A few plain questions ("not sure" is acceptable), then a recommended setup, or two or three to compare, from a simple web app to real-time, streaming or AI systems. Each comes with a free test version and the expected cost for real customers.
- **Design from what you like.** It suggests a look for your customers with three live examples; pick one and say what you'd change. Landing pages get expressive motion, and 3D when you ask. Refine in plain words any time.
- **Engineering to professional standards.** A written spec with a threat model, test-first development in thin slices, and proof for every change: tests and screenshots, never an agent's word. A script runs the build and re-checks every step itself, including deliberate bugs to make sure the tests catch them and a second reviewer who tries to break anything touching logins, payments or deletion. Security is checked against a named standard (OWASP ASVS Level 1) with free scanners, including an attack scan of the running app, before each release.
- **A guided first deploy.** Hosting, accounts, the production database, settings, the address and monitoring, one step at a time. You sign in and paste every key yourself.
- **Material to show.** A brand kit you can open and change at any time, a case study, a live demo (on free hosting where it fits the free limits), and posts with their images in one content library.
- **Ready to be found.** Every product starts with a sitemap and its own title and description; before it goes public, launch prep sets up search and link previews (or say **launch prep** any time), and the store listing for a phone app.
- **A route to customers.** The people who have the problem, email and LinkedIn drafts to them, your leads in a Google Sheet, and weekly signals on what is working.
- **Feedback from users, in one place.** Every product has a quiet feedback form; messages, and issues people open on GitHub, are sorted into bugs, ideas and questions for your approval.
- **A complete record.** Research, prices, verdicts and decisions are saved with their sources.

## Who it is for

- **Founders without a technical background.** Describe the idea in plain words; the plugin handles code, tests and security checks, and explains each decision.
- **Developers who prefer not to sell.** It writes the positioning, pricing, posts and outreach, and identifies the first people to contact.
- **Owners of an app built with an AI tool.** It consolidates the code, backs it up privately, gets it running, and reports what is built, what is missing and where it departs from the plan.
- **One-person studios.** A single brief covering every product: its stage, what awaits your decision and the next step.
- **Anyone preparing a pitch.** A demo, a case study and supporting material for partners, investors or interviews.
- **Founders with notes but no code.** It reads the documents first and asks only for what is missing.

## Typical uses

- **From idea to paying customer:** check it, prove it with real people, build it, launch it and sell it.
- **Recovering an unfinished project:** a clear plan based on what the code actually contains.
- **Finding the next idea:** from real complaints, reviews and gaps that people pay to solve.
- **Pitching with evidence:** a working demo and a case study in place of slides.
- **Managing a portfolio:** several products, each with its stage, verdict and next step.
- **Growing a live product:** feature reviews before building, releases, support replies, help articles and a monthly review.

---

## How it works

**A single entry point.** There is no separate path for new ideas and existing code. Describe what you have, and the flow adapts.

1. **Capture: the idea as it stands.**
   - It asks what you are bringing: the idea itself, your goals, notes and documents, code, or any mix.
   - It reads the material first, then asks only about your intentions, not about markets or figures.
   - "Not sure" is an acceptable answer; the research fills the gap.
2. **Check: is it worth a closer look?** (about 10 minutes)
   - Market, regulation and competitors are researched and summarised on one screen: strengths, risks, whether it can pay, and, where the research finds one, a stronger version of the idea with its selling point and its own verdict.
   - For existing code, it also shows where the plan and the code disagree.
3. **Prove: will people pay?** (about 30 minutes of work, plus your own customer conversations)
   - Customers, channels to reach them, the first version and the economics.
   - You speak with 3 to 5 real people, each asked for a free commitment (the waitlist at the stated price, a pilot date or a letter of intent); a board of three advisers then votes, choosing between your version and the stronger one when both were tested.
   - It ends in the product plan, which you approve.
4. **Build:** the architecture, a name (five options, best first) and a private repository (or keep it on your computer for now), then the spec and threat model, a look picked from a style family and three live sites, a build where every change carries its proof, and a final check in a real browser, including security scans and a load test against your stated scale.
5. **Put it online** (about 30 minutes, much of it your sign-ins): a guided first deploy for paying customers, ending with a check that the live address answers safely, and a one-page runbook.
6. **Launch and grow:** a brand kit and launch checklist, already ticked for how the product sells (positioning, colours, type, logo, brand guide, social images and launch pieces, each with three ranked options), then a case study, demo, posts, outreach, leads and weekly listening. You approve and send everything.

**The verdict is advice, not a gate.** You may say "build it anyway" at any point; it is recorded as your decision.

## Getting started

Requirements: Claude Code on a Pro or Max plan, and two free tools: [Git](https://git-scm.com/downloads), which downloads the plugin, and [Node.js](https://nodejs.org) 22 or newer, which runs it. To check for them, type `git --version` and `node --version` in a terminal.

**1. Install.** In a terminal (PowerShell, Terminal or bash), so that every project has it:

```
claude plugin marketplace add https://github.com/HassanRaza1313/full-stack-founder.git
claude plugin install founder@full-stack-founder
```

Alternatively, in a Claude Code chat: `/plugin marketplace add …`, then `/plugin install founder@full-stack-founder`.

**2. Start.** Open a new Claude Code session and type `/founder:ceo`.

**3. Set up only when needed.**
- The first idea requires no further installation.
- Saying "keep it" creates a private GitHub repository for your ideas (about 5 minutes).
- Building, launching and later stages each install only what they need, and explain why first.
- Sign-ins happen one at a time, in your browser. Passwords are never requested in chat.
- To prepare everything in advance, say "set everything up".

**New users: [the guide](GUIDE.md)** gives short steps for every flow, from install to paying customers.

## Everyday use

Speak to `/founder:ceo` in plain words. For example:

| Say | Result |
|---|---|
| "check my idea: …" | The verdict, in about 10 minutes |
| "prove <idea>" | Customers, pricing, your conversations and the board's vote |
| "build <idea>" | Spec, design, tested build and final checks |
| "my app is in this folder" / a GitHub link | The code brought in, set up, tested and planned |
| "put <product> online" | A guided first deploy, one step at a time |
| "launch <product>" | Case study, demo, posts and video, as drafts |
| "show my brand kit" / "show my content" / "show my leads" | One page to view, then change in plain words |
| "find customers for <product>" | People to contact, and draft messages |
| "add <feature> to <product>" | Reviewed, planned, built and released |
| "can <product> make money?" | Pricing, costs and break-even, with sources |
| "find me ideas in <topic>", or "anywhere" | Real problems people would pay to solve, within limits you can change |
| "make <product> a real product" | Production, the accounts a paying product needs, then the first customers |
| "weekly check-in" | What users said, today's follow-ups and support, in about 15 minutes |
| `/founder:ceo` on its own | Every product and idea, and what awaits your decision |

**Daily routine:** `/founder:resume` to continue where you left off; `/founder:pause` to save everything and free your computer's memory.

**On GitHub:** each idea has a card showing its stage (Idea → Checked → Proven → Built → Live), its verdict and the next step. Each idea's folder opens with a "start here" page.

**Updates:** a session announces when a new version is available. Say "update founder".

<details>
<summary>The seven commands in the / menu</summary>

| | |
|---|---|
| `/founder:ceo` | The entry point: a brief, or any request in plain words |
| `/founder:check` · `/founder:prove` · `/founder:build` | The three stages: worth a look; will people pay; build it |
| `/founder:ask` | Answers from everything already researched and decided |
| `/founder:pause` · `/founder:resume` | Save and stop; continue where you left off |

Everything else is one sentence to `/founder:ceo`: "set everything up", "find me ideas in…", "should I pivot?", "write the marketing plan", "find prospects", "import these leads", "write the sales rubric", "spec it", "design it", "verify it", "put it online", "release it", "showcase it", "announce v1.2", "make it a real product", "weekly check-in", "write the legal pages", "triage support", "check the terms", "what will it cost?", "show the portfolio", "update founder". Not sure what to say? "What else can you do?"

**Level of detail:** say "show me the technical detail" (or "keep it plain") to switch. The technical level adds file paths, commands, test counts and the reasons behind decisions.

</details>

---

## Why it holds up

- **Specialists, not one general tool.** 53 open-source skills, from repositories with 874,000 GitHub stars between them (counted 2026-12-07), each loaded only by the step that needs it:
  - **Ideas, checks and proof:** startup-design, founder-board
  - **Build:** Matt Pocock (spec, test-first, code review), with working methods borrowed from Lauren Tan's pstack (proof of work), Garry Tan's gstack (plan review, QA loop) and Addy Osmani's agent-skills (thin slices, budgets)
  - **Design and motion:** Impeccable, Meng To, Emil Kowalski, GreenSock, Three.js skills (CloudAI-X)
  - **Research, marketing, sales:** Corey Haines
  - **Security, legal and support:** Cloudflare, Anthropic
- **Pinned and tested.** Each release ships the exact skill versions it was tested with. Upstream changes arrive only after they pass.
- **Light on your session.** It adds about 1,800 tokens to every session (measured 2026-12-24). Expert skills load only when a job needs them, and the large ones are read by a helper agent rather than your chat. Using a skill costs the same as running it directly. Research is gathered once by a lighter model and judged from notes. The time, and how much of your 5-hour limit you've used, are said before anything large starts. Everything happens in one chat, kept light: helper agents do the heavy reading in their own fresh contexts and report back briefly.
- **Built-in safeguards.** Once the build stage is set up, before every commit and push in a product repository, a secret scan (gitleaks) blocks keys and passwords, and every build scans all its own commits before anything ships. Verify runs Semgrep, a who-sees-what database test, Supabase's security advisors and OWASP ZAP's attack scan of the running app (in Docker), and reviews against OWASP ASVS Level 1. All are free. Before each release, a fresh agent re-checks the exact commit. New products pin their GitHub Actions to exact commits, and refuse package versions published in the last 7 days.
- **You remain in control.** Nothing is posted, sent, deployed or paid for without your approval. Making a GitHub repo public, or deleting one, always asks you. Inside a product, it can't close your other programs by name. Posts and outreach arrive as drafts.
- **Frees your computer.** `/founder:pause` stops Docker, WSL and every service (1.9 GB freed in testing); `/founder:resume` starts only what is needed.
- **Free until it earns.** Case studies and posts use free hosting, and demos use Cloudflare's free plan when they fit its limits (checked first, and reported if they do not). Paid hosting only with your approval.

## Limitations

- **It does not act in public for you.** You send every post and message.
- **It does not replace a lawyer, an accountant or real customers.** Legal output is not legal advice. Simulated customers never count as evidence.
- **It does not scrape or sign in anywhere.** Sites that block automated reading are read through your own browser, read-only, and only if you have connected it.
- **Large jobs use a lot of your plan.** In our runs a Check took about 6 minutes, Prove about 27, and building a feature 20 to 35. A first version, from its spec to the final check, took about an hour. On a Pro plan, a build can span more than one 5-hour window; it waits for the limit to reset and carries on. Nobody can know a new job's share in advance, so it tells you the time, how much of your 5-hour limit you've used so far, and what the job used once it's done. Our measurements: [costs.md](plugin/references/costs.md).
- **It does not run on a server.** It runs in your Claude Code, with your files and your GitHub account.
- **It does not speak for the skills' authors.** Their open-source skills ship with credit and licences; they have not endorsed this plugin.
- **It does not release phone apps yet.** It can plan and build one, but putting it in the App Store or Google Play is up to you.
- **Going live is guided, not automatic.** You create the accounts, pay for hosting and paste every key; Stripe goes live only on your word. The attack scan and a local database need Docker on your computer; it's asked for only when your product needs it.

## Testing

- **Real conversations.** 28 founder conversations, from a first hello to a release: a stand-in founder talks to the plugin, and every reply, file and command is checked. They cover a new idea, existing code, a first build, small and broken builds, two products at once, and orders hidden in files. In the last full round (24 of them, just before 0.12.1), nothing was released, deleted or made public without a yes. The marks that remained were mostly about wording: a technical word left unexplained, a file path shown, a question not at the very end.
- **Real accounts.** Products have gone live on Cloudflare (with a Supabase database and with a custom domain) and on Vercel, and a build has gone through a pull request with passing checks on GitHub.
- **When things go wrong.** Usage limits, power cuts, set-ups cut off half-way, updates from older versions and uninstalling.
- **The full check, with holes hidden on purpose.** On a product with a database, it found a table of names and phone numbers anyone could open and the missing browser protections, with OWASP ZAP and Supabase's advisors running for real, and advised against going online.
- **A large codebase.** One feature added to an existing app of about 31,000 lines: built, reviewed twice, all its tests passing, in 80 minutes.
- **Getting found, on a live site.** On a sample product online for the test, it found that the page never said plainly what the product is, and two dead links; it made the change in a separate copy and put nothing online.
- **Automated tests** (293) on Windows, macOS and Linux on every change ([`tests/`](tests/)), and installs on bare machines of all three without Node.js.
- **Evals** for the first run, routing, honest verdicts, pinned skills and plain-language onboarding ([`tests/evals/`](tests/evals/)).

**Not tested yet:**
- a person using it from install to first build on a Mac or on Linux: every full run so far was on Windows;
- real payments with Stripe;
- the store listing for a phone app;
- a completely full disk.

## Credits

- Built on open-source skills by ferdinandobons (startup-design), Jake Schincariol (founder-board), Matt Pocock, Corey Haines, Paul Bakaus (Impeccable), Meng To, Cloudflare, GreenSock, HeyGen, Anthropic and others.
- Pinned, unmodified copies ship with their original licences in [`plugin/vendor/`](plugin/vendor/). See [CREDITS.md](CREDITS.md).
- To use a skill outside Full Stack Founder, install the original from its author.

## Security and privacy

- **Privacy:** no server, no analytics, nothing collected. [What goes where](PRIVACY.md).
- **A security problem:** report it privately, as [the security page](SECURITY.md) says.
- **Something went wrong:** [open an issue](https://github.com/HassanRaza1313/full-stack-founder/issues/new/choose).

## License

MIT © 2026 Hassan Raza Mahmood
