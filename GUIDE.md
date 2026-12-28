# Full Stack Founder: the guide

From install to paying customers, step by step. No experience needed.

**How it works:** you type in plain words and it does the work. It stops and asks you whenever a decision is yours. Type the short commands shown here, or just say what you want to `/founder:ceo`.

**Contents:** [1. Install](#1-install) · [2. Start](#2-start-say-what-youre-bringing) · [3. Check](#3-check-an-idea-about-10-minutes) · [4. Prove](#4-prove-it-will-people-pay) · [5. Build](#5-build-it) · [6. Put it online](#6-put-it-online) · [7. Launch and sell](#7-launch-brand-and-customers) · [8. Your own code](#8-bring-in-what-you-already-have) · [9. Every day](#9-every-day) · [10. Set up](#10-set-up) · [11. Stay within your plan](#11-stay-within-your-plan) · [Words](#words-youll-see) · [If something breaks](#if-something-breaks)

---

## 1. Install

**You need:**
- Claude Code, signed in with a Pro or Max plan.
- Two free tools: **Git** downloads the plugin, and **Node.js** runs it. To check, type these in a terminal, one at a time:
  ```
  git --version
  node --version
  ```

Each should show a number, and Node.js should be 22 or higher. If one is missing:

- **Git:**
  - **Windows:** install [Git for Windows](https://git-scm.com/downloads/win) and keep the choices it suggests.
  - **Mac:** `git --version` offers to install it. Click **Install**.
  - **Linux:** install `git` with your system's package manager.
- **Node.js:** download the **LTS** version from [nodejs.org](https://nodejs.org) and keep the choices it suggests.

Then close the terminal, and Claude Code if it's open, and open them again.

**In a terminal** (PowerShell, Terminal or bash):

```
claude plugin marketplace add https://github.com/HassanRaza1313/full-stack-founder.git
claude plugin install founder@full-stack-founder
claude plugin list
```

- `claude plugin list` should show `founder@full-stack-founder` as enabled. It installs for your user, so every project gets it.
- **Start a new Claude Code session.** Plugins load only when a session starts.

**Or inside a Claude Code chat:** `/plugin marketplace add https://github.com/HassanRaza1313/full-stack-founder.git`, then `/plugin install founder@full-stack-founder`, then close Claude Code and open it again.

**Check it worked:** type `/founder` and you should see the command list.

---

## 2. Start: say what you're bringing

```
/founder:ceo
```

- **It asks one thing first: what are you bringing?** Any mix of the idea in your head, your goals, notes or documents, and code (a folder or a GitHub link).
- **Nothing more to install for an idea or documents.** Setup happens only when a step needs it, and it says why first.
- **Just opening a session?** Say hi. It offers a short choice: carry on with your latest product, another project, or something new.
- **Want to keep it?** Say "keep it". The first time, it sets up a private place on GitHub (about 5 minutes) and moves the idea in.

---

## 3. Check an idea (about 10 minutes)

```
check my idea: <your idea, in a sentence or two>
```

- **A few questions about what you want,** never about the market. Up to 3 for an idea, up to 6 with goals. If you brought files, it asks only about what they don't say. "Not sure" is a fine answer: the research fills it in.
- **You confirm "your idea, as it stands"** before anything judges it.
- **It researches** the market, the rules and the competitors.
- **You get one screen:** 🟢 worth building, 🟡 worth a closer look with changes, or 🔴 not as it stands. Then: what's promising, what's risky, and **whether it can pay** (price × the customers it can reach × the cost to serve, in one line). It also says what would change the verdict. If the research finds a stronger version of your idea, it shows that too.

**Then say:** **prove it**, **build it anyway** (your call; the verdict is only advice, and your decision is recorded), **keep it** or **park it**.

---

## 4. Prove it (will people pay?)

```
prove <idea>
```

It takes about 30 minutes of work, plus your own conversations.

- **Customers and demand:** who has the problem, in their own words, and how to reach them.
- **Real conversations:** 10 to 15 people who have the problem, a 20-minute script and two short messages. **You talk to 3 to 5** and tell it what you heard, in any form. Each talk ends with one free ask: the waitlist at the price, a pilot date or a letter of intent. A yes tells you more than praise.
- **The shape and the money:** who exactly it's for, the first version (what's in and out), pricing, costs and break-even.
- **One board vote:** three advisers vote on "build it?". With a stronger version, they vote on "build yours, build version 2, or neither?". Any conditions are in plain words.
- **The product plan:** two pages for you to approve. They say who it's for, the problem and the promise, and why it wins. They also cover the first version, the price and the money, the risks, what's still untested, and what changed from your idea. Every later step works from it instead of asking you again.

**Then say:** build it (or "build version 2"), change it, park it or drop it.

---

## 5. Build it

```
build <idea>
```

| It does | You decide |
|---|---|
| Asks a few plain questions about how big it needs to be ("not sure" is fine). Then it recommends how to build it, or shows two or three setups to compare. Each has a free test version and the cost for real customers | Yes, "show me the choices" or "pick for me" |
| Suggests five names, best first, and makes a private GitHub repo for the product | Yes to the name. Or "not on GitHub yet": it stays on your computer until you say **back it up to GitHub** |
| Writes the spec, with a threat model (what could go wrong for your users' data, and the guard for each). A small change, like one screen, skips the long interview | Approve the spec. Unsure how something should look? Say **want to see 2 quick versions?** |
| **Suggests a look for your customers** and shows three live sites in it | Pick one and say what to change ("2, but greener"). Or say **other styles** to see all eight, or share your own links. Torn between two? Say **see it on my app** |
| Builds the screens, then the critique fixes them, checked in screenshots with real-looking data. Landing pages get expressive motion; 3D only if you ask | Later changes in plain words as often as you like ("calmer", "make it 3D") |
| Builds it test-first, in small parts (about 20 to 40 minutes). The first time, it says what to expect and waits for your **go**. Every change comes with its proof: tests and screenshots, never an agent's word. If it hits a usage limit, it waits for the limit to reset and carries on by itself (up to 6 hours); after that, say **resume**. It ends with what's new, a link to try it, and whether the change can be undone | Try it, then say yes |
| Checks it in a real browser: speed, and how it handles the number of people you expect. Then security, against a named standard (OWASP ASVS Level 1). It runs a secret scan, Semgrep, a who-sees-what database test, Supabase's security advisors, and an attack scan of the running app | Fix anything serious first. Say "fix them" and it reproduces, fixes and re-checks each one |
| Offers the brand and launch checklist, already ticked for how it sells, with 3 ranked options for each | Tick what you want, then pick |

Screenshots of other sites stay private: they guide the design and are never shipped. They're kept on your computer for 30 days, so picking again is instant.

---

## 6. Put it online

**When:** it's checked with no serious problems, and you want paying customers.

```
/founder:ceo put <product> online
```

One step at a time, about 30 minutes, with the monthly cost of every part before you say yes:

1. **Where it runs:** Cloudflare Workers Paid, about $5 a month for all your products (the same setup as your demos). If a product outgrows it: Vercel Pro, about $20 a month.
2. **Accounts,** only for the parts your product uses: hosting, database, error alerts, and email, payments or analytics if it has them. For each: what it's for, the exact page to open and what to click.
3. **The production database,** with backups.
4. **Settings:** it lists the ones still missing, by name only. **You paste every key yourself,** from the provider's page straight into the host. It never sees, types or prints a password, key or token.
5. **The address:** the host's free one first, or your own domain with the exact DNS records to add.
6. **Go live,** on your yes, then a check that it answers, uses HTTPS and sends the security headers. A problem rolls it back before trying again.
7. **Watching it:** error alerts and an uptime check, with the steps.
8. **Written down:** a one-page runbook (deploy, roll back, restore the database, change a key).

Payments go live only on your word, after your business details are in. Later versions: say "**release it**". A fresh agent re-checks the exact version before it ships. If a serious problem is still open, you hear that first, with the choice to fix it.

---

## 7. Launch, brand and customers

| You want | Say |
|---|---|
| A name, colours, type, a logo or a brand guide | `/founder:ceo brand <product>` |
| Your brand kit on one page, to look at or change | "show my brand kit", then "change the colours" |
| A case study with an early-access form, demo, launch clip, posts and video | `/founder:ceo launch <product>` |
| A landing page that people remember: one signature effect | "make it stand out" |
| A short clip of your product in use, playing by itself, for your page or a post | "make a demo video" |
| A short video that explains the problem and how your product solves it | "make an explainer video" |
| People finding your site on Google and in ChatGPT's answers | "help people find my site" |
| A plan for when a company wants to try your product: who decides, a 30-day trial, what to tell whom | "a company wants to try it" |
| Every post, with its words and its picture together, as draft, approved or posted | "show my content" |
| People to sell to, with email drafts in your Gmail and LinkedIn messages ready to copy | `/founder:ceo find customers for <product>` |
| Your leads in a Google Sheet | "show my leads" |
| What users are saying, every week | `/founder:ceo how are users reacting to <product>?` |
| Help with customer questions | `/founder:ceo triage support for <product>` |
| Your week in about 15 minutes: what users said, follow-ups, support | "weekly check-in" |
| A real, paid product: production, payments and the accounts it needs | "make <product> a real product" |

- **Feedback from your users:** every product has a quiet "Feedback" link in its footer. Messages, and issues people open on GitHub, are sorted into bugs, ideas and questions for your yes. A bug is tried on your app first, so only real ones are filed.
- **Found in search:** before a product goes public, launch prep sets its search description and titles, the sitemap and a link-preview image. You can also say **launch prep** at any time. A phone app also gets its App Store and Google Play listing.
- **You post and send everything yourself.** It only writes drafts.

---

## 8. Bring in what you already have

```
/founder:ceo bring in my code: you/my-app
/founder:ceo bring in my code: "C:\Users\you\Desktop\My App"
```

Or just say "my app is in this folder, and my plans are in this Word doc", or paste the GitHub link. It's the same front door as an idea.

- **It asks for your ideas first.** Tell it, or drop notes, Word docs or old plans into the folder it gives you.
- **It compares your plan with your code:** what's built as planned, built differently, planned but not built, and built but in no plan. It asks you only where they disagree.
- **One home for your code** in your products folder. Other copies are merged in and put aside, never deleted.
- **A private backup on GitHub,** with passwords and keys kept out.
- **It gets it working:** installs what the code needs, repairs a moved setup and runs the tests once.
- **Then it checks it like any idea** and plans forward from what's really built.
- **It never changes your code** without a yes.

| Your code | Where its plans and research live |
|---|---|
| A private GitHub repo | In the repo (`product/`) |
| A public GitHub repo, or a folder | In your workspace (`products/<name>/product/`), so research and pricing stay private |

---

## 9. Every day

| You want | Say |
|---|---|
| Where everything stands, what's waiting on you, the best next moves | `/founder:ceo` |
| More detail on every product and idea | `/founder:ceo show the portfolio` |
| Pick up where you left off | `/founder:resume` |
| The next step and why | `/founder:ceo what next on <product>?` |
| Stop for the day: save, back up, free your computer's memory | `/founder:pause` |
| A feature for a product (reviewed, planned, built, released, with a stop for each decision) | `/founder:ceo add dark mode to <product>` |
| Pricing, costs and when it pays for itself, with sources | `/founder:ceo can <product> make money?` |
| A big decision (pivot, price, stop), voted on by three advisers | `/founder:ceo should <product> <your question>?` |
| New ideas from real complaints and gaps, in a field you name | `/founder:ceo find me ideas in <topic>` |
| New ideas with no field in mind: it scans for growing problems and suggests three fields to hunt in | `/founder:ceo find me ideas anywhere` |
| Answers from past research and decisions | `/founder:ask what did we decide about pricing?` |
| Customers, follow-ups and next week's posts | `/founder:ceo run the weekly` |
| A newer version | "update founder", then restart Claude Code |

**Hunting limits:** before every hunt it shows its default limits in one line (business or consumer customers: either; one person can build it in weeks; about $0 to start; software; 6 ideas). Change any of them for that hunt, or say "from now on" to keep the change.

**On GitHub:** open your private workspace (usually `github.com/<you>/studio-workspace`) and click **Issues**. Each idea's card shows its stage (Idea → Checked → Proven → Built → Live), its verdict and what to say next. Each idea's folder opens with a "start here" page.

**Level of detail:** say "show me the technical detail" (or "keep it plain").

---

## 10. Set up

You rarely need to run it: each step sets up what it needs, when it needs it, says why and how long, then carries on. To get everything ready up front:

```
/founder:ceo set everything up
```

- It checks your machine first and shows `ready · automatic · need you`.
- **Automatic** items install in one batch you approve once. **Need you** items come one at a time, each with steps and a link: say `done` or `skip`.
- It never asks for passwords, keys or tokens in chat. Stop at any point; it picks up where it stopped.
- **See what's missing, and change nothing:** `/founder:ceo set everything up: just check`

| Stage | Run | Cost | Claude does | You do |
|---|---|---|---|---|
| Ideas | `/founder:ceo set up for ideas` | Free, about 10 minutes | Git, Node.js, pnpm, the GitHub CLI, Python, your git name with GitHub's private email, your private workspace repo | Have a GitHub account and sign in once in your browser. On a Mac, install Homebrew first |
| Build | `/founder:ceo set up for building` | Free | TypeScript support, current library docs (Context7), Impeccable for design (in each product only), Playwright for browser tests, gitleaks for secrets | Only if your product has a database: install Docker (Mac: OrbStack, lighter); setup shows the steps. Verify offers it once for the attack scan. The database tool (Supabase CLI) comes with the product |
| Showcase | `/founder:ceo set up for the showcase` | Free, or about $10 a year with a domain | FFmpeg and the video skills, the Cloudflare and Vercel tools, read-only access to your signups | Sign in to Cloudflare (demos) and Vercel (your portfolio site). Create one free Supabase project named `studio`. Build your portfolio site with the plugin |
| Going live | `/founder:ceo put <product> online` | The hosting you choose | Checks which tools are signed in and which settings are missing | Create each account and paste each key, one at a time ([section 6](#6-put-it-online)) |

**Your choices:** the workspace repo name (default `<you>/studio-workspace`, private); the products folder (a roomy non-system drive, else `~/Code`); heavy tools on another drive (Windows, small C drive); your site address (your own domain, its DNS on Cloudflare, so demos get `<product>.yourdomain.com`; or free `workers.dev` addresses for now); the media folder (any local folder, or Google Drive for desktop to share it). Demos run on Cloudflare's free plan, which allows commercial use; Vercel's free plan is for your personal portfolio site only. Paying products move to paid hosting when they go online.

---

## 11. Stay within your plan

- **See where you stand first.** Before a long job, it says how long it takes and how much of your 5-hour limit you've used. When it's done, it says what the job used. A new job's share can't be known in advance.
- **Stopped by the limit?** Your work is saved. A build waits for the reset and carries on.
- **Switch off connectors you don't need** (mail, calendar, docs) for founder sessions. Every helper agent loads them before it starts.
- **Research runs lean by default.** A cheaper model gathers the evidence once, and the judging model reads only the notes.
- **Stop after Check** when you only need a quick answer: it's enough to drop a weak idea.
- **Better sources:** connect Claude in Chrome. Research then reads sites that block automated reading (Reddit, G2, Indie Hackers) through your own browser, read-only.

---

## Words you'll see

| Word | Means |
|---|---|
| **Workspace** | Your private place on GitHub for ideas and plans |
| **Repo** | A product's own folder on GitHub, where its code lives |
| **Verdict** | The one-screen answer: 🟢, 🟡 or 🔴, and why |
| **Plan** | The two pages from Prove that every later step works from |
| **Card** | The summary at the top of each idea on GitHub |
| **Board** | Three advisers who vote on big decisions |
| **Proof** | The tests and screenshots that show a change works |
| **P1** | A serious problem. It ships only at zero |
| **5-hour limit** | How much Claude work your plan allows in each 5 hours. Long jobs say how much you've used |

## If something breaks

- **Not sure what's happening?** Say "where are we?"
- **Something failed?** It tells you what happened and the one thing to do. If it doesn't, say "what went wrong?"

| Problem | Fix |
|---|---|
| `Git clone timed out` | Some networks reach GitHub slowly, even when speed tests look fast. Set `CLAUDE_CODE_PLUGIN_GIT_TIMEOUT_MS=600000`, restart Claude Code, and install again. A VPN often helps |
| `Command 'git' not found` | Git isn't installed, or the terminal was open before it was. Install it as in [step 1](#1-install), open a new terminal and try again |
| It says Node.js is missing, or `node` is not found | Install it as in [step 1](#1-install), then close Claude Code and open it again |
| `Host key verification failed` | Use the `https://github.com/...git` address from step 1 |
| `Plugin not found in marketplace` | `claude plugin marketplace update full-stack-founder`, then install again |
| `already on disk` when adding | It's already added. Go straight to `claude plugin install` |
| `/founder:...` commands don't appear | Start a new session. Commands need the `founder:` prefix |
| Setup was cut off half-way | Say it again. It starts over cleanly and keeps the half-made folder |
| `another program has something in it open` | Close the report, editor or terminal it names, then say **resume** |
| `another project's app is open at …` | Pause that product, or say **resume** for this one: it gets its own address. Two products can then be open at once |
| It stopped a command that "closes programs by name" | Nothing is broken: it protects your other programs. It carries on another way |
| A setup step failed | `/founder:ceo set everything up: just check` shows what's still missing |
| Anything else | [Open an issue](https://github.com/HassanRaza1313/full-stack-founder/issues) |
