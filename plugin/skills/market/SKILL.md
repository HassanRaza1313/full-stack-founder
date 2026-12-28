---
name: market
description: Marketing department for any product. Copy, posts, carousels, videos, emails, case study, announcements, plan, calendar; and getting found on Google and in AI answers. Drafts you approve and post; every asset logged.
argument-hint: "copy | post | carousel | video | email | case-study | announce <what> | launch | plan | calendar | search   [product]"
disable-model-invocation: true
user-invocable: false
---

# /founder:market

Rules: `${CLAUDE_PLUGIN_ROOT}/references/journey.md`, `knowledge.md`. Gate: `showcase` (copy-only work can run without FFmpeg; `search` needs only `build`; a video's five lines come before the gate, since they need no tools).

**Inputs:**
- `.agents/product-marketing.md`. If it's missing, build it first with the `product-marketing` skill, from `product/plan.md`.
- Real facts only: the changelog, shipped specs, and quotes from `research/voice/` that have permission.
- **CTA:** Track 1 sends people to the case study and its early-access form; Track 2 to sign-up.
- **UTM:** `utm_source=<channel>&utm_medium=<organic|paid|email|referral|community>&utm_campaign=<campaign>`.

| Item | Makes | Skills |
|---|---|---|
| `copy <page>` | Landing, pricing or onboarding copy, 2 headline options, a CRO pass | `copywriting`, `cro` |
| `post <topic>` | One post per channel asked for (LinkedIn, Instagram, X, a story), each **the words and the picture together**: the words in the brand's voice, the picture as a small HTML page in the brand's colours and type (`brand/`, `DESIGN.md`), rendered at the channel's size by `content.mjs add --html`. Target-community versions where their rules allow | `social`, `copywriting` |
| `carousel <topic>` | An 8–10 slide PDF at 1080×1350 | HTML slides in the product's tokens → Playwright CLI PDF |
| `video demo\|vertical\|brag\|explainer` | 60–90 s at 1920×1080, 30 s at 1080×1920, a launch reel, or 45–60 s that explain the problem and how the product solves it (Hyperframes' explainer type; follow **Videos** below for all four). The product on screen is recorded with `node "${CLAUDE_PLUGIN_ROOT}/scripts/demo-walkthrough.mjs" --steps <knowledge folder>/demo-steps.json` (`--loop`: a self-playing, muted loop with a visible cursor for the landing hero and launch posts, with `loop.html` to embed) while the app runs (`commands.dev`, seeded with `commands.seed`) | `hyperframes`, `brag`. Credit brag's CC BY music in every post that uses it |
| `email <purpose>` | Waitlist, launch, onboarding or win-back emails | `emails` |
| `case-study` | Problem, research highlights, personas, USP, design, architecture, demo, what's next | `copywriting` |
| `announce <feature\|vX.Y.Z>` | A post, an email update and a changelog line, from the release notes | `social`, `emails` |
| `launch` | Showcase's launch prep first if it hasn't run (search and link previews; the store listing for a phone app). A cheap real-world test first, then a dated countdown, the launch-day run sheet (Product Hunt kit, directories, community posts) and the first 30 days | `launch`, `directory-submissions` |
| `plan` | `marketing/plan.md`: ICP, positioning, messaging (3 pillars with proof), channels, whether using the product shows it to someone new (an invite, a shared page), 90-day calendar, budget, KPIs | `marketing-plan` |
| `calendar` | The next 4 weeks in `marketing/calendar.md` | `content-strategy` |
| `search` | People find the site on Google and in AI answers (ChatGPT, Perplexity): **Getting found** below | `seo-audit`, `ai-seo` |

**Videos:**
1. **Decide first.** Before anything is set up or recorded, show five lines and wait for a yes: the story (one sentence, start to finish), how it moves, the light and colours, the camera (what it's close to, and when), the sound (music, voice or none). No tool names, sizes, colour codes or font names in it. The yes is for these five lines only, so don't list tools to install: after it, the gate asks about any missing tool as its own question, and you say how long making it takes before you start. Several videos at once: one set for all of them. Every fact in it comes from the product's own files; with no source, it's out.
2. **They watch it twice.** You can't hear it. With the video: "Watch it once with the sound off. Then play it again with your eyes closed. What felt wrong?" Fix what they say, once, then it's a draft like any other.

**Getting found** (a site that's online, or about to be):
1. One `builder` reads both skills by path (`node "${CLAUDE_PLUGIN_ROOT}/scripts/skill.mjs" <name>`; the chat doesn't), checks the live pages (not online yet: the running app), and writes `marketing/search/<date>.md`: what's fine, what's in the way, and the 3 changes that would bring the most of the right people, each with why. AI answers: can their crawlers read the site (`ai-seo`'s `check-ai-crawlers.mjs <address>`), and does a page say plainly what it is, who it's for and what it costs.
2. **What people already search:** with their free Google Search Console export (Performance → Export, dropped in the chat), it starts from the searches where they're just off page one (positions 8 to 20), by `seo-audit`'s `rankings-push.md`. Without one, say once what it would add and how to turn it on; never guess a position.
3. Show the 3 in plain words, with the notes as a link: "[the full notes](marketing/search/<date>.md)", and, with no export, the one line on what it would add. To the founder, a branch is "a separate copy of the app", a pull request "the changes, ready for you to look at", and the checks are "the checks pass", not their names. On a yes, the `builder` makes them on a branch, runs the product's checks and opens a pull request; nothing goes live by itself. Anything left to fix (a failing check, an old test) goes back to that `builder`: the chat never edits the app itself, not even one line. The page's words follow `copy`'s rules.
4. Say when to look again: about a month. No daily job.
**Never:** a promise of a place on Google; a page written only for search engines; an invented figure, review or mention. `llms.txt` is optional: Google says it ignores it.

**The library:** every piece goes in with `node "${CLAUDE_PLUGIN_ROOT}/scripts/content.mjs" add --channel <channel> --title "<title>" --copy <its words file> --html <its picture's page> --campaign <campaign> --media "<media>/<Name>"` (a video or PDF: `--image <file>`). "**Show my content**": `content.mjs page`, and show its image. When the founder approves or posts one: `content.mjs status <id> approved|posted --url <the live post>`. Photos or illustrations an image tool should make: prompts in the campaign folder's `prompts.md`, or the founder's own image tool if they have one connected; never claimed as made here.

**Save:**
- **Copy** goes in `marketing/<item>/<date>-<slug>.md`.
- **Media** goes in `<media>/<Name>/Marketing/<date>-<campaign>/<channel>-<slug>.<ext>`, with `prompts.md` for images the user makes.
- **Log** each asset in the `Content log` Sheet, or tell the user which rows to add.

**Close** with `state.mjs set "growth=content <drafts> drafts · <posted> posted · last <date>"` (from `content.mjs list`).

**Rules:** drafts only, and the user posts. No invented numbers, quotes or testimonials. `builder` writes; positioning changes go to `architect`, then the user. Close with previews, where each asset is saved, and posting times.
