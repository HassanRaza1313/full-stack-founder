# Changelog

## 0.16.1 · 2026-12-30

The full check, tried on a real product with a database, two holes hidden in it.

- **The database checks can't pass by mistake.** Supabase's own check found a table anyone could open, but its answer was misread as "fine". A result that can't be read is now a failure. If you ran a full check on a product with a database before this version, run it again.
- **The "who sees what" test finishes.** It stopped with an error at a correctly locked table, so it never named the open one. New products get the fixed test; say **continue** in an older product and it's brought up to date.
- **The full check starts the product's database itself**, brings it up to date, and stops it afterwards.
- **A dropped internet connection is not a fault in your app.** Downloads are tried again, and what still can't run is reported as "didn't run", with what to do.
- **Honest build times.** On a large app (over 10,000 lines) a build takes an hour or more, not 20 to 40 minutes; it says so first.
- **Sharp recordings.** Your app was recorded at 800 pixels wide, in videos and in the looping demo on a landing page. Now it's full size.
- **Videos have a place in the content library**, each shown with a picture from it.

## 0.16.0 · 2026-12-29

Videos people want to watch.

- **Your look, not a slide show.** A video starts from your product's own design. With no design yet, you pick one of three looks first. Every scene has to be a picture, with full-screen colour, something always moving, and one moment people remember.
- **Three frames before the whole video.** You see the opening, the big moment and the ending, and say what to change, before the rest is made.
- **Shorter:** 25 to 30 seconds for a product that does one thing, with the product on screen in the first 5.
- **It checks its own work:** it looks through the finished video, redoes weak scenes, fixes small flaws and sets the usual loudness before you see it.

## 0.15.0 · 2026-12-28

Sell to a company, and get a landing page people remember.

- **"A company wants to try it":** one page on who decides, who uses it, who can block it and who they listen to; how each one's day changes; a 30-day trial with one team and one number that shows it worked; and who to tell what each week. What you don't know yet is marked as a guess. Names of people and companies stay out of your code.
- **"Make it stand out" aims higher.** Every screen of the page now has something worth looking at, such as your product at work with sample data, and one moment people would show a friend. You see the suggested effect and two others before it's built. The review scrolls the page from top to end, on a wide screen and a phone; before, it only saw the top.
- **Two more effects to choose from:** a sky that changes as people scroll, and a trail of photos that follows the pointer.
- **"Help people find my site"** says what a free Search Console export would add when you don't have one.
- A video skill already in the product's own folder isn't asked for again.

## 0.14.0 · 2026-12-28

Two products can now be open, built and checked at the same time; and your product is easier to find, better filmed and more honestly checked.

- **"Help people find my site":** it looks at Google and at AI answers such as ChatGPT, and names at most three changes worth making. They're made only on your yes, and nothing goes live by itself. With a free Search Console export, it starts from the searches where you're just off page one. Uses Corey Haines's `ai-seo` skill, pinned like the rest.
- **Serious security findings are tried for real,** on the copy running on your computer, as the demo users: "signed in as one test user, I could open another's list". One it couldn't prove keeps its place in the report.
- **Videos start with five lines to agree on:** the story, how it moves, the light, the camera and the sound. When it's made, you watch it once muted and listen once with your eyes closed. New: an explainer video.
- **One glossary for your product's words,** in the format the interview skill already uses, and every session is told to use it. Bringing in existing code offers to start one.
- **Each product has its own addresses on your computer,** for its app, its browser tests and its local database. Before, they all used the same ones: a check could pass or fail on another product's app, and a second local database couldn't start.
- **Products you already have** get their own the next time you say "resume", when another product has the same ones. It isn't done while that product is open.
- **A check never uses another project's app.** If one is open at the address, it says which, and nothing is reported as passing.
- **Pausing "invoice" no longer closes "invoice-pro".** A name that starts the same isn't the same product.
- **Pausing on Windows no longer stops half-way** when another program on the computer has a symbol like → in its command.
- **Pausing on a Mac now closes the app.** Before, the app, its test browser and its watchers could stay open.
- **Fewer questions before setup:** at most three choices each, and none that your plan already answers. Files are shown as links with a plain name, not as paths.
- The plugin's own quality checks (evals) are no longer part of the install.

## 0.13.0 · 2026-12-25

The stages now check what they hand to each other, so a problem in one is named before it reaches the next.

- **The handoffs between the stages are checked.** What the next stage really reads is now in one place (`handoffs.mjs`): the stage that writes the file checks it, and the one that uses it reads it the same way. A new way of working inside one stage can't quietly break the next.
- **A spec whose stories the build can't read stops the build,** and says why. Before, the check that every story has a test passed with nothing checked.
- **A note after the `parts:` line no longer gives a product every part of the template.** A part that doesn't exist is named instead.
- **"Put it online" and "release it" name a serious problem that's still open,** before anything else. Before, a release could be told that the quick check was enough.
- **A typo in the product's settings file stops the check.** Before, it turned every check off, and a failing app came out as passing.
- **A damaged list of posts is never replaced by an empty one:** adding a post stops and says which line to fix.
- **A version is tagged only when its fresh check passed,** on the code that's released.
- A confirmed idea isn't asked about again, and a full check counts, however the agent wrote the line. A verdict that would leave a proven idea showing as unproven is caught before it's recorded.
- Choosing the architecture offers three sizes, not four, with a suggestion first.
- For contributors: replayed conversations can't open Cloudflare's real sign-in page.
- For contributors: `node tests/what-to-test.mjs` names the conversations a change needs.

## 0.12.2 · 2026-12-24

- **The launch plan gives the right build time:** about 20–40 minutes, as the build itself says. 0.12.1's plan said 30–60.
- **The analyst agent gets its own settings again.** A colon in its description made Claude Code drop them, since 0.3.0: its model (Opus) and its limit to reading and writing files. A test now checks every agent and skill header for this.
- **The README and the guide match the plugin again:** times that agree with each other, its measured size (about 1,800 tokens a session, not 1,500), and a plain list of what hasn't been tested yet. The guide has three more fixes for common problems.

## 0.12.1 · 2026-12-24

Fixes from live tests on Cloudflare, Supabase and Vercel, and from replaying founder conversations.

- **Safer:**
  - **Your other programs are left alone.** A check could run a command that closes every Node program on the computer. Inside a product, commands that close programs by name or by port are now stopped; the plugin closes only what it started.
  - **Making a GitHub repo public, or deleting one, always asks you.** A release needs its own yes: a yes to a check or a backup isn't one.
  - Orders hidden in code, notes or web pages are ignored, and you're told.
  - Your plans and verdicts never become a web page unless you ask.
  - Two products saving to GitHub at the same moment no longer share a temporary file.
- **Going live:**
  - **Supabase:** changes now reach the live database (a newer Supabase tool only changed the one on your computer). You see the list of changes before you say yes.
  - **Vercel:** the first deploy no longer fails with "No Output Directory", and the sign-in works inside the Windows desktop app.
  - **Cloudflare:** the check sees private settings you've already saved, and adding your own domain keeps the free address working.
- **Setup:** one that was cut off half-way starts over cleanly and keeps the half-made folder. Names with accents or in other scripts get a proper folder name.
- **Clearer conversations:**
  - A check says how long it takes and what it covers, then waits for your go.
  - A check, a verdict and a build end with one question or one next step.
  - A small, clear feature goes straight to its write-up. "Pause this, let's work on that" does both.
  - Plainer words, and times instead of tokens everywhere.
- **Windows:** starting a new build with the last build's report open in another program no longer crashes: it says what to close.
- **New pages:** [security](SECURITY.md), [privacy](PRIVACY.md) and a bug form; the README lists the limits.
- **Bundled skills:** marketing updated to v2.14.64, animation and 3D updated.

## 0.12.0 · 2026-12-21

- **Plain words for you:**
  - Every build ends with what's new (each story in a few words), how to try it, and whether the change **can be undone** with one click or **can't easily be undone** (it changes saved data, payments or deletes data).
  - Before the first build, a short notice says what to expect (the time, your usage so far, agents run commands) and waits for your go.
  - Sessions open with a short choice: your recent product, another one, or something new, plus at most one tip.
  - A writing standard for everything you read (short, literal sentences), checked by `voice.mjs`.
- **Costs you can check:** before a long job you hear the time and how much of your 5-hour limit you've used; after it, what the job used. No tokens, dollars or guesses (`usage.mjs`).
- **Checks when they're worth it:** it offers a check when your product's own history calls for one (never checked, before the first time online, or a risky change since the last one). At release it recommends a full or a quick check, and says why.
- **Styles first:** design shows 3 styles drawn on your product, the best fit first, then live sites in the style you pick.
- **Fewer wrong turns:** a really unclear request is confirmed in one line before anything starts; a clear one just starts. A spec's questions come together (at most 8), each with a recommendation, and one "yes" takes them all.
- **Design says about 20 minutes and your usage** before the first pick, never a token count.
- **A failed check keeps the line that says what failed,** not only the end of a long log, so the fix starts from the cause.
- **A preview link is mentioned only when there is one:** a product that isn't online yet is started for you instead.
- **Going online says how long it takes,** and helps you make the hosting account before it opens the sign-in page, which waits only 2 minutes.
- **Going live on Cloudflare works on Windows as it comes:** no Developer Mode or other system setting to change.
- **No long job you didn't ask for:** "make it better" gets one recommended next step with its time, and waits for your yes. A check says first that its findings go on your product's GitHub list.
- **Words, never hidden commands:** setup and the next steps no longer name commands that aren't in the menu.
- **The guide says you need Git and Node.js** before installing, how to check for them and how to get them. If Node.js is missing or old, the plugin says so when a session opens and offers to install it (before, its checks just failed, the one for passwords and keys included).
- **From an independent review of this version:**
  - **Going live on Cloudflare** names the public settings that are still empty, test values or this computer's own address before the build, and the check afterwards catches an app built with them (before, sign-in and data could call the founder's own computer). Existing settings files are added to, never replaced.
  - **A release asks for one clear yes** that names what becomes public, what customers get and any change to saved data.
  - **Nothing is uploaded unchecked:** without the password and key checker (gitleaks), a build, a push, an import or a first backup stops and offers to install it, on Linux too.
  - **Agents that write code treat web pages, issues and imported files as data,** never as instructions.
  - **The optional database backup** refuses to run in a public repository.
  - Fixed: pausing on a Mac or Linux left a build's agents running; work on a product's own rate limiting was taken for Claude's usage limit; a secret scan with the founder's own settings was replaced; recording a check committed unrelated unsaved notes; a spec named with spaces couldn't be built; changing colours counted as a change to secrets; a preview link was promised when a host was only mentioned.
- **Pause one product cleanly:** "pause" stops only what that product started, and says so.
- **Tested with 20 real founder conversations** (`tests/flows/`): a stand-in founder talks to the plugin from a first hello to a release, and every reply, file and command is checked.
- **Small changes go fast:** a one-screen change skips the spec interview and the threat model: one story, one ticket. In testing, a one-line change took about 10 minutes from words to a reviewed build.
- **See it before you pick:** "**see it on my app**" shows your main screen in the 2 or 3 styles you're torn between; "**want to see 2 quick versions?**" answers a layout question in pictures. Both are thrown away after the pick.
- **Design:**
  - The critique checks the design laws people feel without naming them (thumb reach, one standout action, a response within 0.4 s, real progress, a first run that ends on a win).
  - Screens get full feedback states (pressed, pending, done, failed; a disabled button says what's missing).
  - Bold-colourful can go neo-brutalist and playful can go clay.
  - Screenshots show filled screens: an app that saves data in the browser gets sample data (`shots.mjs --storage`), and the fixes are checked with it. (A first version failed on Windows every time; found in a live run and fixed.)
  - "Make it stand out" adds one signature effect to a landing page (a checked catalog); a self-playing demo loop for launch posts.
- **The build runner:**
  - Reviewers write the failing test for each finding, and Sonnet makes the fix.
  - The architect checks its own skeleton; the mutation sample runs alongside the browser tests; big changes (over about 1,500 lines) are reviewed per ticket, then as a whole.
  - Decided tickets in one folder share one builder (up to 3), each still checked.
  - A one-page report (`.artifacts/build/report.md`).
  - Agents never change the plugin: a step that does stops the run (only new changes count).
  - A ticket's work must be committed before it counts as done.
  - A finding the re-review marks fixed is closed, and counted once.
- **Verify runs headless** (`verify-run.mjs`), like the build: the scripted checks, then QA and security at once, one reply. It lists every `shortcut:` comment as debt, and the feature map in the verification skill is kept by the runner. Support and listen try a reported bug before filing it.
- **Rules in code, not prose:** new products' lint enforces outside calls through adapters, settings through one file, no effects in pages and no type casts outside the shared package. A ratchet lets an adopted codebase keep its old violations but never add new ones. Learned rules also come from mutation survivors and your pull request comments. The template's rules add soft delete (hidden, purged after 30 days).
- **Safer supply chain in new products:** GitHub Actions are pinned to exact commits; Dependabot waits 7 days after a release; pnpm refuses package versions under 7 days old, releases whose publishing got less trusted, and dependencies fetched from outside the registry.
- **Fixes:**
  - **the secret scan covers folders with a space in their name:** the scan failed on them without a word, so code could be saved to GitHub unscanned. Now a scan that can't run stops the upload;
  - **the secret scan on GitHub no longer fails on a product's first upload** (the ready-made scan step asks for a commit that doesn't exist yet). Older products get the fix with the catch-up;
  - new products start with current GitHub build tools, so they don't open with a pile of update requests;
  - bringing in your own code no longer searches the whole drive for minutes;
  - each build gets a branch named after its feature (every build used `build/specs`);
  - a build's closing words say where it is, what to say next and what your yes does, and a build not on GitHub no longer says it is;
  - the next step in your product's notes is updated with every stage;
  - new products keep the whole sentence about organisations in their Terms page;
  - marking an idea as shipped changes only its stage and next step, never its description;
  - saved test reports no longer fail a new product's own checks;
  - a build that stopped partway says its time before it carries on;
  - going online, it signs this computer in to the host for you: you only click Allow;
  - setup stopped at its lint step (the ratchet broke the product's own strict lint);
  - a product not on GitHub yet no longer shows a link to a repo that doesn't exist;
  - a verify rerun reports only its own cost;
  - Semgrep's results are saved as UTF-8 on Windows;
  - the security agent can run `/security-review` headless;
  - the Next.js dev badge is off in new products (it covered links in screenshots);
  - **Docker only when needed:** it's asked for at the build stage only when a product has a database, and verify offers it once for the attack scan; a browser-only app never needs it;
  - **the database checks run on a founder's machine:** setup installs the Supabase CLI inside the product, but verify's who-sees-what test and advisors, and deploy's sign-in check, looked only for a system-wide copy and were skipped; the deploy, release and verify cards now give `pnpm exec supabase …`;
  - **the trust check covers recent releases only** (`trustPolicyIgnoreAfter`, 28 days): on every release line it stopped a fresh setup at a two-year-old package (`undici-types` 6.21.0);
  - **every build scans its own commits for keys and passwords** before anything ships: the commit check missed a commit staged in the same command, and a build kept on your computer never reached the push check;
  - **Impeccable comes with each product, not your whole computer:** setup adds it to the product's own settings (committed, so every copy has it), switched on only there; the design step adds it to older or adopted products. Outside those products, install it yourself if you want it;
  - **every code change goes through the build runner:** asked to fix a bug and build it, the chat had written the code itself, skipping the review, the secret scan and the report;
  - **the product's lint skips Claude Code's `.claude/` folder,** which Claude Code rewrites in its own format (new products' `pnpm check` failed on it);
  - **an app too slow to start for the browser tests** (a cold or busy computer) is tried once more, and never sent to fixers as a code bug; if it repeats, you hear it's the computer;
  - **a small change finishes cleanly:** the build's done check no longer asks a short-path change for a threat model, or a build without tickets for ticket notes; the report gives the agents' working time when a build paused, and says what the review *found*;
  - **Docker installed but closed** is "not run: open it", never a failed check (verify checks the engine, not just the command);
  - **the headless verify runs the attack scan:** it starts the app when Docker is here, and stops it after (before, the scan could never run on that path).

## 0.11.1 · 2026-12-10

- **Do the tests catch wrong code? (mutation sample):** before the review, the runner makes up to 12 small deliberate bugs in the code the build changed (a flipped comparison, "and" for "or", minus for plus, false for true). It runs, against each one, the unit tests that import that file. The bugs no test noticed go to the reviewer, who turns the ones that matter into weak-test fixes. In the live test it caught 9 of 12, and the 3 weak tests it found were fixed before the pull request.
- **Builds run from your chat:** the build no longer needs a stage agent. Its card is one call to the runner, which starts the agents itself.
- **A usage limit doesn't stop a build:** an agent stopped by a limit runs again when it resets (checked every 15 minutes, for up to 6 hours) and isn't counted as a failed try.
- **Progress while it runs:** one line per agent as it finishes (step, agent, model, time, first line of its answer).
- **Older products catch up:** on resume, `catch-up.mjs` fixes what newer templates changed, and commits it on its own: the secret scan's pull request permission, and ignoring browser test output.
- **Key flows add up:** each build's new flows are added to the product's verification skill. Before, they replaced the flows already there.
- **Fixes:**
  - a fix round that commits nothing is sent out again, with why, instead of being re-reviewed;
  - a ticket's copy of the repo is always made fresh: on Windows, a folder left over from an earlier build was reused as a broken copy.

## 0.11.0 · 2026-12-09

- **The build loop runs in code:** a build is now driven by the build runner (`build.mjs next`). The chat starts the agents it names and asks it again; the runner checks every step by re-running the proof itself, so nothing is done on an agent's word:
  - each ticket's tests must **fail before** the ticket and **pass after** it;
  - a ticket that changes a test the skeleton wrote is sent back (only the architect may change one);
  - lint and types run on what changed, then the full suites;
  - the review, up to two rounds of fixes, each fix round **re-reviewed**;
  - then the pull request, and **waiting for CI** (a red CI goes back as a fix).
  A ticket fails twice → the architect; it fails again → the founder is asked.
- **Tickets at once:** tickets that change different files run at the same time, each in its own copy of the repo on its own port, then merged; a merge conflict goes back to the agent.
- **Every user story is tested:** packets name the stories they prove, tests tag them (`[S3]`), and the runner checks every story has a test.
- **Learning from mistakes:** after each build, `learn.mjs` looks across past builds' runner reports, reviews and verify findings; a kind of mistake seen twice becomes a proposed rule (a lint rule, a check, a test habit), recorded in `docs/engineering.md` when accepted.
- **Quality in rules:** new products lint strictly. No `any`, no non-null assertions, no raw colours outside the theme (a GritQL rule), a complexity cap, no unused code, no stray `console.log`. Every page gets an accessibility check (axe) on each browser-test run.
- **No model runs the loop:** `build.mjs run` drives the whole build itself. It starts each agent headless (`claude -p`) on that agent's own model and effort, runs parallel tickets truly at once, and logs each agent's time and cost. The chat makes one call and reads one reply (`done` or `needs-you`, with what each model `spent`). The `next` loop stays as the fallback.
- **Each model does its kind of work:** Opus plans and judges (skeleton, review, the landing-page plan, discover's product review), and Sonnet does what was decided (tickets, fixes, re-reviews of fixes, custom-stack scaffolding, landing-page builds, `polish` and `document`, listen's analysis). Fixes that touch login, payments, deletion, migrations or secrets are still re-reviewed on Opus, and a diff that touches them gets a **second, adversarial reviewer** whose only job is to break it.
- **Less reading, less waiting:** the runner writes the reviewer's input itself (the suites' results and the diff, without lockfiles or generated files) and runs lint, types and unit tests at once. Ticket agents check their work with `build.mjs prove`, the runner's own check, so what they run and what the runner accepts are the same thing.
- **Tickets in their own copies find their files:** packets and the context pack are ignored by git, so the runner now gives them by full path; before, a ticket running in its own copy would not have found them.
- **Faster tickets at once:** each ticket's own copy installs its packages side by side with the others (they ran one after another, about 4 minutes for two). A builder that finds its ticket wrong ("needs architect") hands it straight to the architect, instead of a second builder trying and failing.
- **Secret scan on pull requests fixed:** new products' secret-scan workflow lacked `pull-requests: read`, so it failed with a 403 on every pull request (Dependabot's too). Products made before 0.11.0: add that line under `permissions:` in `.github/workflows/gitleaks.yml`.
- **CI read for the right commit:** after a push, the runner waits until CI has runs for that commit before reading the result, so it never reads the previous commit's checks.
- **Small specs build in one step:** when the architect's core already builds the whole spec (pure logic, no screens), no tickets are needed; each story's tagged test proves it, and the review comes next. Before, that skeleton was sent back for having no packets, or for having no key flows when there are no screens.
- **Smaller fixes:** test counts are added up across a monorepo's packages; browser test output is ignored by git in new products.

## 0.10.5 · 2026-12-08

- **Windows products pass their own checks:** new products keep LF line endings (a `.gitattributes`, and the template is written with LF), so `pnpm check` no longer fails with line-ending errors on Windows.
- **A stopped build carries on cleanly:** the build's done check now reads proof files saved with a byte-order mark (as Windows PowerShell writes them), which made a finished build look unfinished.
- **Safer by default:** new products send HSTS and a starter content security policy, which the deploy check looks for.
- **Backing up to GitHub:** if the secrets check (gitleaks) can't run, `--publish` now says so instead of pushing quietly.
- **Store listing:** a phone app's App Store and Google Play copy from launch prep goes in `product/showcase/store-listing.md`.

## 0.10.4 · 2026-12-08

- **Launch prep, any time:** say **launch prep** or "get it ready for search" and one agent sets up how the product shows in search and link previews: its description, page titles, a sitemap, a robots file and a 1200×630 preview image (plus the store listing for a phone app). It used to be a "launch check" at the end of showcase, which could read as a report and waited on the case study and videos. Showcase and the market launch still run it first.
- **Draft policies stay out of search:** new products' sitemaps leave out the privacy and terms pages until the legal pages are reviewed.

## 0.10.3 · 2026-12-08

- **Design fixes are checked on screen:** after the design review's fixes, the screens are photographed again at phone size and looked at, and the design step can't close until that newer picture exists. Before, the fixes could go in unchecked.
- **Any long stage can run on its own:** once nothing is left for you to decide (after your pick in design, or a build), the rest runs in one stage agent even when you started that stage directly, so your chat stays light.

## 0.10.2 · 2026-12-08

- **Picking a look again is instant:** reference-site screenshots are kept on your computer for 30 days, and kept sites are shown first, so a second pick opens no browser. A page that loads blank (a bot check or a pop-up) no longer counts: the next site on the list takes its place.
- **Reference sites stay fresh:** a monthly check loads every site on the list and flags any that broke, to swap for another.
- **Not on GitHub yet:** at the name step you can keep a new product on your computer only. Its research stays backed up in your workspace, and steps that need GitHub say so. Say **back it up to GitHub** any time: it checks for secrets, then makes the private repo.
- **Builds that stop carry on:** a build says up front that it takes about 30 minutes and may hit a usage limit. If it stops, say **resume**: it picks up at the first unfinished part and never redoes finished work.
- **A lighter chat on long runs:** in a playbook, build, verify and the rest of design after your pick each run in one stage agent, so your chat keeps only the results. A stage you start on its own ("build it") still runs in the chat. Older Claude Code versions fall back to the chat automatically.

## 0.10.1 · 2026-12-07

- **Hunting with no field in mind:** "find me ideas anywhere" (or "surprise me" with nothing in your portfolio yet) scans across fields for growing problems: wish lists, rising searches, new rules and platform changes. It suggests three fields, each with linked signals, and hunts the one you pick.
- **Hunting limits you can see and change:** every hunt first shows its default limits in one line (business or consumer customers, one person building it in weeks, about $0 to start, software, 6 ideas). Change them for that hunt, or "from now on" (saved as `hunt.limits` in the workspace settings). Each hunt's file records the limits it ran with.
- **Fix: code you bring in gets the same product plan.** Adopt wrote its own kind of `plan.md` (a list of what to finish, fix or cut), which later steps would have misread. It now writes the standard two-page plan, with that list as "The first version", and the founder approves it like any other plan.
- **Design that suggests instead of quizzing:** it recommends a style for your customers and shows three live sites in it, all in one step: pick one and say what you'd change. "Other styles" shows all eight; your own links or an unusual look get researched. The plugin ships five checked sites per style, so most looks need no research. One Opus agent then writes the design contract from your pick, with no throwaway previews. Screens follow simple-first rules: one main action each, short navigation, details one click away.
- **Motion-led websites:** landing, marketing and portfolio pages get expressive motion by default (GSAP, directed by Meng To's Awwwards skill), and a 3D or shader hero when you ask for one. A separate review judges the motion with Emil Kowalski's standards. Say **calmer** or **make it 3D** to change it. Product screens keep calm motion from the design's own tokens.
- **Faster builds:** a spec makes as few tickets as the work needs (one screen with one flow is one ticket). Tickets run one at a time, each proving only its own change; the full test suites run once, at the review. Tickets run in parallel only on big builds, each in its own copy of the code. New products pin the Next.js version and come with Playwright, Vitest and axe set up.
- **Verify checks what changed:** after the first full check, verify covers only what changed since the last full security audit, unless the change touches sign-in, payments, user data, migrations, secrets or access rules, or the last full check is over 30 days or 5 releases old. Say "full check" any time.
- **Pages research can't read:** sites that block automated reading (Reddit, for one) are listed, at most five, and if your Chrome is connected you're asked once whether to read them there, read-only.
- **Cloudflare first for hosting:** demos go on Cloudflare Workers' free plan at your own domain (`<product>.<your domain>`, with its DNS on Cloudflare) or a `workers.dev` address; production defaults to Workers Paid ($5 a month for the account). Vercel Pro only if a product outgrows Workers.
- **Help that starts short:** three lines and the words to say, with everything else on request, grouped by where you are. Next steps everywhere are words you can say back, never a command missing from the `/` menu. "Make it a real product" and "weekly check-in" now reach their flows; before, nothing led to them.
- **Plain words for every level:** simple words first, with the real term once in brackets where it helps you search for it or talk to a developer. Several decisions due together still come as one question with recommended answers.
- **A lighter install:** the plugin no longer carries its own test suite, two bundled skills whose process the build briefs replace (`implement-spec`, `implement`), or the test files and OpenAI configs that come with some upstream skills.
- **Better tests and reviews:** the architect writes each build's tests by Matt Pocock's test guides (behaviour through public interfaces, expected values from the spec, mocks only at the edges), and the review adds his two checks: against the spec (missing work, work nobody asked for) and against code standards, with a baseline of classic code smells.
- **Found in search:** new products come with a sitemap, a robots file and their own title and description. Before a product goes public, a launch check runs Corey Haines's `seo-audit` and adds a social preview image. A phone app heading to the App Store or Google Play also gets its store listing (`aso`).
- **Fixes from a full run of every stage** (adopt, check, a hunt, prove, a small build, verify, the deploy check, the brand kit and a launch post):
  - The build could stall at the end: Claude Code doesn't let agents edit files under `.claude/`, where the product's key flows live. They now go in by script (`verify-skill.mjs --flows`), from the build and from QA.
  - The money check read nothing when the conversion range was written as low and high fields. Check now says the format, and the script accepts both.
  - The brand kit showed the colour options as well as the pick, titled the page in the lightest colour, and missed type written in other common ways. It now reads only the pick, titles in the darkest colour, and reads `Headings: **Inter**` or a table row too. The brand step names the formats.
  - The deploy check assumed Vercel when the product's hosting record chose Cloudflare, and asked for an error-reporting key the record ruled out. It now follows the record.
  - "Show my content" made no preview picture. It does now, with the posts' pictures.
  - The template's privacy page described data, cookies and an error service a simple product doesn't have. It now says only what's true for the parts the product keeps.
  - Names and contacts had no home when no media folder was set. They now go in a private folder beside the workspace, outside git, and you're told once.
  - Running a vendored Python script left a cache folder that made the skills check fail. The check ignores it now.

## 0.10.0 · 2026-12-06

- **One product plan.** Prove ends with `plan.md`, two pages you approve: who it's for, the problem, why it wins, the first version, price and the money, risks, what's still untested, and what changed from your idea. Every later step reads it instead of eight discovery files. "Build it anyway" from Check writes it too, with what Prove would have tested marked as untested.
- **A rough money check in Check:** price × customers it can reach × cost to serve, by script (`money.mjs`), as one line in the verdict ("Can it pay?").
- **Feature reviews sized to the change:** small changes go straight to the spec; medium ones get one Sonnet review against the plan; big ones (new customers or price) get a lighter Check first. A change to who, why, the first version or the price updates the plan.
- **Design starts from references, not rules.** Say how it should look in any form: words, sites or apps you like, screenshots, or "not sure". A researcher finds live sites that fit and the competitors to stand apart from; `moodboard.mjs` screenshots them with eight style specimens we wrote, numbered on one board. You react ("2 and 5, not the dark ones"), the directions are built from that on your real key screen, and you change the picked one in plain words ("greener", "rounder buttons") as often as you like. The contract names its assets: Lucide icons, shadcn/ui blocks, Unsplash photos, LottieFiles or GSAP motion. Screenshots of other sites stay private and are never shipped.
- **Engineering, from the best of three stacks** (borrowed into our briefs, not installed): from Lauren Tan's pstack, each product gets its own verification skill (`.claude/skills/verify-app/`, written at setup by `verify-skill.mjs`; `app-check.mjs` starts the app, checks every key route and screenshots it); every ticket proves itself (`status: PASS` with test output and screenshots, enforced by `done.mjs`); bugs are reproduced before they're fixed and refactors pin behaviour first; and a fresh agent re-checks each release on its exact commit. From Garry Tan's gstack, an engineering plan review before the core is written, and the QA loop (each P1 reproduced, fixed and re-run). From Addy Osmani's agent-skills, tickets as thin vertical slices, boundaries and performance budgets in every spec.
- **Security against a named standard:** a threat model in every spec (`docs/threat-model.md`), the review judged against OWASP ASVS Level 1 (`references/security.md`), and two more free scans in `verify.mjs`: OWASP ZAP's baseline scan of the running app (in Docker) and Supabase's security advisors. Docker is now a build requirement.
- **A guided first deploy** (`skills/deploy`, "put it online"): where it runs and what it costs, each account one at a time, the production database, every setting checked by name only (`deploy.mjs check`; you paste every key yourself), the address, then `deploy.mjs smoke` for HTTPS, health and the security headers, monitoring, and a one-page runbook.
- **Brand kit, any time:** "show my brand kit" makes one page from the brand files (`brandkit.mjs`); "change the colours" reruns just that item.
- **A content library:** each post is its words and its picture together, the picture rendered from HTML in the brand at each channel's size; every piece is tracked as draft, approved or posted (`content.mjs`); "show my content" shows them all.
- **Sales:** email drafts go to Gmail for you to send; LinkedIn messages come as copy-ready drafts (no API, and automating it risks the account); "show my leads" mirrors the lead tracker to a Sheet in your Drive (`pipeline.mjs rows`).
- **Leaner and checked end to end:** every skill card, brief and reference was checked for missing scripts, briefs, stages and commands. Verify and the next-step rules now lead to "put it online" before the first release, and the help list includes deploy. Pocock's `retro` was removed because nothing used it, leaving 51 pinned skills. `diagnosing-bugs` now runs for bugs that one try doesn't reproduce.
- **Departments on one page:** `STATE.md` keeps one line per department (product, design, engineering, security, ship, growth), updated by the steps that change them, so the CEO reads one page.
- **Orchestration without waste** (from a token audit of the full build: 99% of its 14.9M tokens were re-reading context, 1% new output). Every decision stays on Opus; the savings come from shorter, fresher contexts and fewer turns:
  - **The chat is a thin orchestrator:** it holds decisions and short reports; agents and scripts do the reading and the chores.
  - **Read, decide, write, stop:** an agent that reads a lot ends once its result is written, and the next starts from that file.
  - **Design contract first:** an Opus agent reads the design references once, shows the directions and writes the contract for the one it recommends into `DESIGN.md` (at most two pages), so taking the recommendation needs no second agent. Sonnet builds the screens from it without opening the references. An Opus critic judges screenshots against the contract and writes a fix list.
  - **Skeleton first:** an Opus agent writes the product's core (data model, types, API signatures, domain rules) and every other ticket's tests, plus a one-page packet per ticket. Decided tickets go to Sonnet, whose job is to make those tests pass unchanged; anything undecided stays with Opus. An Opus review reads the diff, not the agents' histories.
  - **One chat, kept short:** the founder never opens a new chat. Design, build and verify each have a short stage card for the chat and briefs only the agents read, and a stage closes only when `done.mjs` confirms its files (the design critique can no longer be skipped).
  - **Size limits** for contracts, packets and reports (`references/stages.md`), and turn budgets for each agent.
- **Scripts for the mechanics**, each one call that returns a few lines: `verify.mjs` (every check), `issues.mjs` (files findings, turning duplicates into comments), `state.mjs` (STATE.md, index and commit of named files), `names.mjs` (domain availability), `context-pack.mjs` (a one-page repo brief for ticket agents), `shots.mjs` (every screenshot at every size, of a running app or a folder of previews), `contrast.mjs` (colour contrast for every pair), `done.mjs` (whether a stage really finished).
- **The template fits the product from the start.** The architecture step writes which parts the product uses (database, sign-in, payments, email, analytics, rate limits, bot protection), and setup removes the rest by script (`trim-template.mjs`): their code, settings, docs and the lines on the privacy, terms and help pages. No agent has to find and cut them during the build.
- **Hooks that save turns:** the product's stage and next step at session start; formatting and the garbled-text check after every edit; refusing reads of installed code, raw logs and huge files; and each agent's turns, tokens and model logged to `.artifacts/agent-usage.jsonl`.
- **Measured** on the same product and prompt (2026-11-30 and 12-01): design alone from 6.0M to 3.6M and verify alone from 4.6M to 1.65M; the chat stays at 0.4–0.8M per stage. A whole build with every step enforced (critique and fixes, template trim, browser tests, review fixes) is 15.7M and $11.50, against 14.9M and $8.21 for 0.8.0, which skipped some of them: Opus now writes the spec, the core and the tests.
- **Fixes from those runs:** the template's feedback form passes its own lint and hides itself without a database; the skeleton removes template parts the product doesn't use (privacy lines about payments it doesn't take); the setup check no longer trusts a cached pass for a tool that has left the PATH; Semgrep runs when pip put it outside the PATH; artifact folders use the local date; `shots.mjs` works in folders with spaces and can start the app or serve previews itself; new products ignore `.playwright-cli/`; doctor finds Semgrep in pip's user folder; a stage only closes once its work is committed.

## 0.9.0 · 2026-11-29

- **Architecture fitted to the product.** Before setup, a new step asks how involved you want to be ("pick the best setup for me" or "show me the choices"), then up to six plain questions (how many people at once, anything live, what it handles, where it is used, anything sensitive, a monthly limit), where "not sure" takes the safe default. It recommends one setup, or compares two or three, each with a free test version and the expected production cost, and saves `04-product/architecture.md`. `references/architecture.md` maps each need to proven parts, from Postgres to WebSocket services, event streams, vector search and Python services.
- **Any stack.** Product setup reads the architecture: the studio's web template when it fits, or (`--stack custom`) only the studio's files (docs, the secret check, knowledge folder), with the chosen stack scaffolded from its official starters and its own CI and commands.
- **Load tests.** When the architecture sets a scale or speed, verify load-tests a local production build against it (autocannon, no install).
- **A stronger version of the idea.** Check writes `version-2.md`: your idea changed only where the case against hurts most, kept only with a clear selling point and difference, each with its own light. Prove tests both in the same run and the same conversations; the board chooses between them; you decide.
- **A free commitment test.** Each customer conversation ends with an ask that costs nothing: the waitlist at the stated price, a pilot date, or a letter of intent. The scorecard counts commitments above praise.
- **The brand and launch checklist.** After the first version, one screen of everything marketing can make, already ticked for how the product sells. Each picked item comes as three ranked options (five for names) with a recommended pick, in order: positioning, name, voice, colours, type, logo (drawn as SVG, or prompts for an image tool), a one-page brand guide, social images, then the launch pieces.
- **In-app feedback.** New products get a quiet "Feedback" link in the footer and one box at the bottom of the help page. Messages are rate-limited, stored in a server-only table with the page, time and status, and read with `feedback.mjs`. Listen and support sort them, and issues outside people open on GitHub, into bugs, ideas and questions for your yes.
- **Semgrep installs after Python** in the build setup, and verify installs it instead of skipping it.
- **Tested in the sandbox** (2026-11-29), all eight cases passing: Check produced a stronger version (yours 🔴, version 2 🟡; 1.8M tokens, 6 min); Prove tested both and the board chose between them (4.0M, 20 min, simulated panel); the architecture step compared three setups for a live-video product with prices checked that day (0.4M, 2 min) and picked the standard setup for a small app (0.5M); setup built that custom stack, a web app, phone app and video relay, with 16 tests passing (3.0M, 17 min); the brand checklist reached the colours (0.9M, 3 min); listen found an issue opened by an outside person (0.6M).
- **Fixes from those runs:** Prove keeps `version-2.md` in step with what was tested; a custom setup carries on to the roadmap and backlog; every promise in an architecture (how long data is kept, how fast it updates) is checked against the provider's own documentation; voice is always ticked on the brand checklist, and type for consumer products.
- **Not yet tested:** the feedback table on a real database (the form and `feedback.mjs` have unit tests).

## 0.8.0 · 2026-11-29

- **A shorter menu.** The `/` menu lists seven commands: ceo, check, prove, build, ask, pause and resume. Every other step is one sentence to `/founder:ceo` ("verify it", "write the marketing plan", "set everything up"), and every step closes with the words to say next rather than a command to type.
- **Lighter chats.** Large expert skills (marketing, sales, legal and security, 15–30 KB each) are read by the agent doing the job instead of being loaded into the chat. `skill.mjs` identifies them.
- **Security checks at no cost:**
  - A secret scan (gitleaks) before every `git commit` and `git push` in product repositories. It has no effect elsewhere.
  - Semgrep (OWASP Top 10) in verify.
  - A who-sees-what database test in new products: row-level security on every table, no private rows for signed-out visitors, and no access to another user's rows.
  - Security rules for the builder on every change: permission checks on every route, no secret keys in the browser, parameterised database queries.
- **Design in order:** tokens (colour, type and spacing), then components, then pages, then a polish pass that includes a phone-width check.
- **Sales records by script.** After Prove, "write the sales rubric" defines the target customer, disqualifying rules and follow-up cadence, for your approval. `pipeline.mjs` imports leads from any CSV, removes duplicates, scores and tracks them, and lists the day's follow-ups within a daily cap. It never sends anything.
- **Inventory before questions.** `inventory.mjs` lists code, tests, documents, deployment settings, research and the verdict, and marks each stage done, partial or missing, without spending tokens.
- **Stage contracts** (`references/stages.md`) define what each stage reads and writes, so an expert skill can be replaced without affecting the others.
- **Tidier repositories:** new products start without empty folders. Screenshots, Lighthouse reports and test logs go to a git-ignored `.artifacts/` folder; test runs save the full log there and report only counts and failures.
- **Demos on Cloudflare Workers.** Its free plan permits commercial use (Vercel's free plan does not). The showcase confirms the demo fits the free limits first, and reports plainly if it does not.
- **The verdict, in one line at build.** If it was not green, the build states so and continues. The decision remains yours.
- **Level of detail:** "show me the technical detail" adds file paths, commands and test counts; "keep it plain" restores the default.
- **Complete starter pages in new products.** Help, What's new, Privacy and Terms now carry formal, standard text instead of placeholders. The product's name, operator, contact address, jurisdiction and service providers are set in one file (`apps/web/lib/site.ts`); the What's new page is built from `CHANGELOG.md`; the legal pages show a draft notice until they have been reviewed. "Write the legal pages" tailors them to the product.
- **Fixes found by the full build-stage test:**
  - New products kept the Tailwind loader out of `next.config.ts`, so no styles reached the page. The template now keeps it.
  - The test counter read 0 tests in monorepos. It now reads the whole output.
  - Product setup now finds the GitHub owner without being told, keeps the idea's stage label until the build starts, and saves the next step in words.
  - Build now records the stage as "building", and verify commits its summaries locally.
  - Semgrep's install folder is now added to PATH on Windows and Linux.
  - Files rewritten through Windows PowerShell 5.1 could garble characters ("–" became "â€“"). Agents now edit files with the Edit and Write tools, and `env.mjs text` checks for garbled text before every pull request and in verify.
- **Other fixes:**
  - Prove's money step runs on an agent that can execute the finance model's Python.
  - The two first-run evals match the current front door and verdict lights.
  - The brief no longer reads old "/40" scorecards as the score.
- **New smoke cases:** a full build stage (product setup, spec, design, build and verify), verify on a freshly built product, and "keep it". Measured: build stage 14.9M tokens in 53 minutes; verify 4.6M in 7 minutes, with no serious findings.
- **README: measured facts only,** in a formal register. Re-measured, the plugin adds about 1,500 tokens to a session (0.7.1: about 1,400); the earlier "about 700" came from an older build. Check and Prove times match the test runs, and free demo hosting is described with its limits.

## 0.7.1 · 2026-11-27

- **Bring any mix.** "What are you bringing?" is no longer a pick-one: the idea in your head, your goals, notes or documents, and code can all come together. Capture brings the code in, reads every source you name (a separate notes folder as well as the code), and always asks once for what's only in your head. Tested on a fresh computer with code, a separate plans folder and a wish only in the founder's head: the brief and the plan-versus-code map used all three and caught two contradictions (0.75M tokens, $0.63).

## 0.7.0 · 2026-11-27

- **One front door for everything.** Say what you're bringing to `/founder:ceo` (an idea, an idea with goals, notes or documents, a folder of code or a GitHub link) and the flow adapts. There's no longer a choice between "a new idea" and "adopting": Capture notices code and brings it in on the way (one home, a private backup, setup and tests), then Check, then the plan forward. `/founder:adopt` still works as a shortcut.
- **Setup just in time.** Nothing needs setting up before your first idea: the Check runs right away and saves to your home folder. Each step sets up only what it needs when it needs it ("To save this privately, I need you signed in to GitHub. About a minute."), then carries on where you were. "Keep it" makes your private workspace and moves the idea in.
- **Setup, simpler:** it opens with what this unlocks and how long it takes, names each item by what it does for you, decides the defaults and shows them in one line, takes sign-ins one at a time with "done", "skip" or "later", and goes straight back to what you were doing. Saving ideas no longer installs pnpm or Python: they're part of the build stage now.
- **Fixes found by the fresh-computer runs:** creating the workspace failed on a computer with no git name yet (it now signs the first commit with your GitHub login), and a test run could change this computer's `STUDIO_DIR` setting (isolated runs now leave it alone).
- **Measured on a brand-new computer** (sandbox, 2026-11-27): an idea, 1.15M tokens and 5 minutes to the verdict; notes, 1.19M and 5 minutes; a code folder, 1.13M and 3 minutes to the plan forward; a GitHub link, 0.85M and 2 minutes to setup and passing tests.
- For testing: `FOUNDER_STATE_DIR` and `FOUNDER_TRIAL_DIR` run the scripts as a brand-new computer; `workspace.mjs show` reports a missing workspace as a normal first run, with where trial ideas are kept.

## 0.6.0 · 2026-11-27

- **Your idea first, then the judgment: Capture → Check → Prove → Build,** for a new idea and for code you already have.
  - **How far along are you?** Just an idea, goals in mind, or work done. The questions follow from it: up to 3, up to 6, or only the gaps in what you brought.
  - **Intent, never facts.** It asks what you want to build, for whom, why, and your limits. The market, competitors, prices and rules are research's job.
  - **"Not sure" is a good answer.** It becomes a question the research answers, and the verdict says what was filled in (for example, who it's for).
  - **Work already done:** your documents are read first, you see a short "what you already have", and the interview (Pocock's `grilling`) asks only about gaps and contradictions: at most 2 rounds, 8 questions.
- **Adopt is the same journey, with code attached:** Capture with a plan-versus-code map (built as planned, built differently, planned not built, built in no plan), then setup and tests, then Check, then the plan forward from what's really built.
- **Build it anyway.** The verdict is advice, not a gate: every stop offers it, and it's recorded as your call.
- **A "start here" page** in every idea folder, linking each result by what it means, not its folder name.
- Fixes: adopt, hunt and idea pointed at the quick read and framing interview that 0.5.0 removed; a test now fails on any link to a mode that no longer exists.

## 0.5.0 · 2026-11-26

- **From idea to build in three plain stages: Check → Prove → Build.** Say "check my idea", then "prove it", then "build it".
  - **Check** (about 10 minutes): three questions about your idea first, then research, then **what's promising and what's risky, written separately**, and one verdict: 🟢 worth building, 🟡 worth a closer look with changes, or 🔴 not as it stands, with up to three better versions.
  - **Prove** (a few hours, plus your conversations): customers, how to reach them, the first version, pricing and the numbers, your conversations with 3 to 5 real people, then **one board vote**: build it? Everything feeds the spec, design and marketing.
  - **The expert work** is startup-design (research waves, interviews, strategy, money, validation) and founder-board, the same skills as before, now run by stage instead of by command.
- **One verdict file per idea, in plain words:** under 250 words, no shorthand or source codes, technical terms explained once.
- **An idea card** at the top of each catalog issue: the stage (Idea → Checked → Proven → Built → Live), the verdict and the next words to say.
- **Fewer stops before code:** two board votes became one, and the separate framing interview became three questions.
- **A fresh chat per stage:** each stage ends with what to say in a new chat, because a long chat re-reads its whole history (a quick read cost 2.85M tokens late in a long chat, against 0.7M fresh).
- **Lighter to run:** the chat no longer reads the expert skills itself (its agents read the parts they need), and one script finishes a stage (labels, card, log, index, commit). Measured in a sandbox: Check 1.16M tokens in 7 minutes (2.76M before these changes); Prove 3.82M in 16 minutes, start to verdict.
- Board members run as lighter agents. `/founder:discover` is now the feature review only.

## 0.4.3 · 2026-11-26

- **Know when there's an update, and get it in one step.** When a session starts, a new release is announced in one line (checked at most once a day, about 3 seconds, no tokens). Say "update founder" (`/founder:update`): it installs the latest version and lists what's new. Turn the notice off with `"updateCheck": false` in `studio.config.json`.

## 0.4.2 · 2026-11-26

- **Lighter helpers, your connectors untouched.** The builder and architect agents now list only the tools they use, so they no longer load your mail, Drive, Sheets and other connectors on every start. A builder starts at about 12k tokens instead of 36k; nothing changes in your other sessions.
- **Connector steps run in the main session:** listen's gathering, and finance's Stripe and Sheets work.
- A test checks every agent keeps its own tool list.

## 0.4.1 · 2026-11-25

- **Saving a folder to GitHub works without a git name set up.** `/founder:adopt` now falls back to your GitHub login for the first commit, as it already did for the email.

## 0.4.0 · 2026-11-24

- **Bring in code you already have, and get it ready to build** ([#1](https://github.com/HassanRaza1313/full-stack-founder/issues/1)). `/founder:adopt` takes a GitHub repo or a folder on your computer, vibe-coded or not, or just "I built an app" to `/founder:ceo`.
  - **Your ideas first:** before reading the code, it asks what you have in mind. It copies your plans, notes and Word or PDF documents into one folder (the originals stay put). Your ideas are inputs to the review, never straight to the backlog.
  - **Understands it with you:** a brief from the code and your answers, the framing interview to confirm it, and an optional honest score.
  - **A plan, and your ideas reviewed:** finish, fix or cut, in order. Each idea gets a recommendation, with the review scaled to its size: small fixes go to the backlog, direction changes go to customers and the board. Your strong preferences have to be argued against explicitly, and you can overrule.
  - **Set up and tested:** installs what the code needs (Node, Python, Go or Rust), repairs a setup that was moved from another folder, runs the tests once and checks the app loads.
  - **One home for every copy:** other copies on your computer are found; their own files (data, settings, specs) join the main copy, and the copies are put aside, never deleted.
  - **No GitHub copy yet?** It offers to save the code privately, keeping `.env` files out and stopping if it finds anything that looks like a key.
  - **A ready checklist** in the product's state, ticked only when each part is really done.
- **Works on any stack.** Verify, design, legal, market, release, support and showcase now use each product's own commands and paths (`services.json`) instead of assuming the template's pnpm, Supabase and Vercel.
- **Simple for anyone.** A "Speak plainly" rule for every flow: defaults over questions, one question at a time, plain words, progress as a checklist, and next steps as words you can say back.
- **Measured costs for almost every flow,** from a sandbox run of all of them, replacing the old estimates (`references/costs.md`).
- **Fixes:**
  - resume and the setup check now find products whose plans live in your workspace;
  - release, verify, spec and showcase find the plans folder from inside a product repo (`where.mjs`);
  - `next` maps a product's stage to the right setup stage;
  - a parked idea's reason now shows in the portfolio;
  - flows commit only the files they wrote;
  - no path from your computer is written into shared files.
- **Tests:** 22 automated tests run every script end to end against a stand-in GitHub, plus checks of every flow's references and plain-language rules, on Windows, macOS and Linux on every change. A smoke runner (`plugin/tests/smoke.mjs`) drives all 26 flows headless in a sandbox before each release. Plus a new eval for plain-language onboarding.

## 0.3.0 · 2026-11-24

- **Lean research, measured.** Two new agents. A `researcher` (Sonnet, only search, fetch and file tools, a fixed budget, few turns) gathers evidence once into a notes file. An `analyst` (Opus, no web) judges from those notes. On the same ideas:
  - the quick read went from about 4.5M to 0.7M tokens, scoring 18/40 against 17/40 before;
  - the hunt went from about 4M to 1.2M tokens;
  - every agent now starts lighter, because it loads only the tools it needs.
- **`/founder:adopt`** brings in a repo you already have: a catalog entry, a knowledge folder, and state, roadmap and engineering notes read from the repo. It never changes your code. Public repos keep their knowledge in your workspace (`products/<repo>/product/`), so research and pricing stay private.
- **Measured costs** in `references/costs.md`, counting cached re-reads. Older estimates are flagged as probably low.
- **Fixes:**
  - the no-setup quick read now saves to `~/founder-trial/`, because Claude Code blocks writes inside `~/.claude`;
  - adopting works when Google Drive isn't running.
- **Guide:** a "Save tokens" section, and how to bring in an existing repo.

## 0.2.5 · 2026-11-23

- **One source for status.** The brief and the portfolio read every product's status from GitHub, so every computer shows the same picture. The copy on your computer is only checked for sync: "3 changes not pushed" or "2 commits not pulled" appear as warnings with the command that fixes them. If GitHub can't be reached, the brief shows your computer's copy and says so.
- **No computer paths in the catalog.** A product's catalog entry stores only `repo: owner/name` and its media folder's name. Each computer finds the code under its own products folder and the media under its own media folder, both chosen in `/founder:setup`.

## 0.2.4 · 2026-11-23

- **The catalog is the register.** The brief and the portfolio now start from your workspace repo's idea issues: an idea with `repo:` is a product. Each product's status comes from its own repo (`product/STATE.md`), read from the copy on this computer, or straight from GitHub when it isn't here. Products on another machine now show up, and unrelated folders in your products folder no longer do. Nothing scans the drive.
- Retired products and closed ideas appear in `/founder:portfolio`, not in the brief.

## 0.2.3 · 2026-11-23

- **A much faster brief.** `/founder:ceo` with no direction took over a minute, even with an empty portfolio: a lookup agent made about ten searches, some across the whole products drive. A new script, `scripts/brief.mjs`, gathers everything in one call in about two seconds, so the brief now takes about 15 seconds. An empty workspace gets a three-line answer.
- **`/founder:portfolio`** uses the same script (`brief.mjs --all`), with closed ideas, scores, phases and learnings.

## 0.2.2 · 2026-11-23

- **Frame the idea first.** Validation now starts with a short interview (Matt Pocock's `grilling`): who it's for, the problem, the picture in your head, money, success and limits. It's saved as `brief.md`, and research, pricing, the board and the spec all work from it. `/founder:discover <idea> --frame` runs it on its own.
- **Fix:** the spec interview (`grill-with-docs`) depends on Pocock's `grilling` skill, which wasn't shipped. It's now pinned, making 52 skills.
- **README:** short bullets in place of long paragraphs.

## 0.2.1 · 2026-11-23

- **Free hosting by default.** Showcase no longer needs a domain: case studies and demos can live at a free `.vercel.app` address. Your own domain (about $10 a year) is an optional upgrade, any time.
- **Setup asks your choices up front:** a free site or your own domain, and a local media folder or Google Drive.
- **A step-by-step guide** (`GUIDE.md`): install, setup by stage (what Claude does, what you do, your options), and the journey from idea to launch.
- **Install by the GitHub web address**, which avoids SSH errors.

## 0.2.0 · 2026-11-22

The plugin becomes a product anyone can install.

- **Its own repo.** Your ideas, settings and lessons live in a private workspace repo, which `/founder:setup` creates or clones.
- **`/founder:setup`:** everything from a brand-new machine to a paying product, in four stages (`requirements.json`, checked by `doctor.mjs`). Automatic items install in one approved batch; manual steps come one at a time.
- **`/founder:pause` and `/founder:resume`:** save, push and stop everything a product runs, Docker and WSL included; pick up later and start only what's needed (`product/services.json`).
- **Enhancements:** `/founder:idea` adds features to an existing product's backlog, with their own stages.
- **Knowledge you can find again:** dated result files with a summary header, an `INDEX.md` per product with stale results flagged, and `/founder:ask` to answer from them.
- **Playbooks:** `/founder:run validate | feature | showcase | first-customers | pricing-review | health | graduate`, or your own.
- **`/founder:portfolio` is the home screen,** with a `help` menu.
- **One journey standard** for every skill: an opening card, progress, decisions with recommendations, a closing card with the next step.
- **Every Track 1 command:** `/founder:discover` (new products and enhancements), `/founder:research`, `/founder:finance`, `/founder:spec`, `/founder:verify`, `/founder:release`, `/founder:showcase`, `/founder:market`, `/founder:sales`, `/founder:listen` and `/founder:next`. Building uses Pocock’s `/implement-spec` and design uses `/impeccable` directly, with studio’s rules in each product’s `docs/engineering.md`.
- **Lean on tokens:** skills about a third shorter, reference files halved, the product `CLAUDE.md` about half, the doctor gives one-line gate checks, and subagents reply in a few lines while full output goes to files.
- All scripts rewritten in Node, so they work on Windows, macOS and Linux.
- **Pinned specialist skills, nothing global:** 51 third-party skills from 8 repos ship inside the plugin as unchanged copies pinned to one tested release each, with their licences (`plugin/vendor/`, `vendor.json`). Setup no longer downloads 37 skills (only the 3 video skills, pinned, at the showcase stage), nothing is added to your other sessions, and upstream changes reach you only in a tested release. `scripts/vendor.mjs` verifies the copies, checks upstream monthly and syncs new versions; `CREDITS.md` lists every version.
- **Try it before setup:** with no workspace, `/founder:ceo` offers a quick read of one idea with nothing installed (about 80k tokens, 10 minutes); setup later moves it into your workspace.
- **Cost before you run:** every journey shows its estimated tokens and time first, with the cheapest stopping point; over 1M tokens asks once. Each step logs its tokens in `runs.md`, so estimates become measurements (`references/costs.md`).
- **The case against:** every quick read starts with an independent pass arguing the idea fails, with sources, and each score has to answer it.
- **Six commands to start with:** the README and `help` lead with `/founder:ceo`, `hunt`, `board`, `ask`, `setup` and `pause`/`resume`; the rest sit under direct control.
- **Sites that block bots:** research reads Reddit and similar pages through your own browser when it's connected (read-only), or says which sources were only partly read.
- **A lean download:** the repo holds only what the plugin needs to run, plus its tests. Design docs, concepts and history moved out, the icon shrank from 424 KB to 19 KB, and the vendored skills no longer carry their own upstream test folders.
- **Tests and proof:** a `claude plugin eval` suite (first run, routing, honest verdict, pinned skills), all passing on Windows; a "What it doesn't do" section; and a "plan only" rule, so asking `/founder:ceo` what it would do never starts work.
- **Install that is tested like a user:** every push installs the plugin from the public repo on fresh Windows, macOS and Linux machines and checks the installed copy. The README has fixes for a slow clone, SSH host-key errors and a half-added marketplace.
- **Honest platform status:** built for Windows, macOS and Linux, tested end to end on Windows; automated checks run on all three on every change.
- **Windows long paths:** setup turns on Git's long-path support, a common cause of broken installs.
- **Idea hunt:** `/founder:hunt` finds product ideas from real complaints, reviews, competitor gaps and demand signals, using Corey Haines's `customer-research` and `competitor-profiling`, with sources for every claim.
- **MengTo restored:** `build-awwwards-quality-sites` for marketing and landing sites, plus `no-ai-design-slop` as a quality gate. The audit wrongly reported it gone.
- **CEO front door:** `/founder:ceo` gives a brief across every product, or runs a plain-words direction end to end. New: `/founder:board`, `/founder:legal`, `/founder:support`, `/founder:finance pulse`, and the playbooks idea-to-launch, customer-test, finance-check, weekly, monthly-review and raise. Every job is routed to a proven skill (`references/skills.md`).
- **Audit fixes.**
  - Commands are `/founder:<name>`: Claude Code requires the plugin prefix, so the plugin id is the short `founder`.
  - `/founder:spec`, `/founder:build` and `/founder:setup-product` now load Pocock's user-only skills through `scripts/skill.mjs`, instead of trying to invoke them.
  - Dropped MengTo's retired skill.
  - Added `startup-positioning`, `offers`, `marketing-plan` and `content-strategy`, plus requirements for Homebrew, the Supabase MCP, the portfolio site and Google connectors.
  - Flow gates run in 0.2 s when everything passed in the last week, and about 4 s fresh, down from 6–14 s.

## 0.1.0 · 2026-11-21

First version: `/founder:idea`, `/founder:portfolio`, the product template and `setup-product`.
