---
name: architecture
description: Choose how a product is built (its technical setup) from what it must do, in plain words. Asks how involved the founder wants to be. Then a few simple questions, where "not sure" is a fine answer. Then it recommends one setup or compares two or three. Each comes with a free test version, and what production would need and cost. Runs before the product is set up, or on "change the technical setup".
argument-hint: "[idea or product]"
disable-model-invocation: true
user-invocable: false
---

# /founder:architecture

Rules: `${CLAUDE_PLUGIN_ROOT}/references/journey.md` (especially **Speak plainly**). Gate: `ideas` (it only writes files). `F` is the idea's folder, or the product's knowledge folder (`where.mjs`). The patterns: `${CLAUDE_PLUGIN_ROOT}/references/architecture.md`.

**Open** in up to three lines: "Before I set up <name>, I'll choose how it's built: what it runs on, where its data lives and how it grows. A few quick questions; 'not sure' is a fine answer. About 5 minutes."

1. **Read first:** the brief and `plan.md` (no plan yet, as after "build it anyway" from Check: say "First I'll write the plan, about 3 minutes", then one `architect` writes it from the brief, the verdict and Check's files, as `${CLAUDE_PLUGIN_ROOT}/references/plan.md` says, with everything Prove would have tested under **Still untested**; the founder approves it), and for existing code `00-intake/plan-vs-code.md` and the code's own setup. Whatever they already answer is not asked again, and neither is a question whose answer they make clear: say that answer in one line as an assumption.
2. **How involved?** One question, with the default for their detail level (`workspace.mjs show`):
   - "**Pick the best setup for me**" (default for `plain`): ask at most the first three questions below; the rest is inferred from the brief, and each inference is said in one line.
   - "**Show me the choices**" (default for `technical`): every question that isn't answered yet, then two or three setups side by side.
3. **Questions,** one at a time, each with at most 3 options, your suggestion first. "Not sure" always works: it takes the safe default and says which.
   1. **How many people at once,** at launch and in a year? (a handful · hundreds · thousands or more)
   2. **Does anything happen live while people watch?** (no · updates, like chat or prices · more: audio, video, games, or many people editing together)
   3. **What does it mainly handle?** (accounts and records · files, photos, audio or video · something heavier: AI, searching documents, or a constant stream of data)
   4. **Where is it used?** (web · phones · both · needs to work offline)
   5. **Anything sensitive?** (no · payments · health · children · money or regulated finance · personal data in a specific country)
   6. **A monthly limit for running it** once it's live? (free while testing · under $50 · under $500 · whatever it takes)
4. **Design** (one `architect`, which reads the answers, the files from step 1 and `references/architecture.md`, and checks current prices on the providers' own pages): the setup, each part linked to the need that requires it. Nothing is added "for later" without a need; nothing a need requires is left out to keep it simple. Every promise in the plan (how long data is kept, how fast it updates, where it's stored) is checked against the chosen provider's own documentation; where the provider can't do it, the plan says what fills the gap (for example a cleanup job) and when it must exist. Where the studio's default (`stack: template`: Next.js, Supabase, Cloudflare) meets every need, it's the pick.
5. **Show the recommendation,** in plain words, on one screen:
   - **Recommended: <a plain name, e.g. "Web app with live updates">**, in one sentence, and two or three lines on why it fits their answers.
   - **To test it now (free):** what runs, and where (this computer, or free hosting).
   - **For real customers:** what to buy, with an estimated monthly cost at their numbers, and what changes from the test version. The code is kept; the production parts are swapped in when they're ready.
   - **Choices** (if they asked to see them): a small table of two or three setups: good for, the trade-off, test cost, production cost, how hard it is to change later. Then "Pick: …".
   - Technical names appear once, in brackets, after the plain words: "a message queue (Kafka)".
   Their reply: "**yes**", a pick, or a change ("we'll need offline"), which reruns only step 4.
6. **Save** `F/04-product/architecture.md`:
   ```markdown
   ---
   topic: architecture
   stack: template            # template | custom
   parts: db, auth, payments
   decided: 2026-11-29
   test: Docker on this computer, Cloudflare Workers free plan
   production: about $60 a month at 1,000 users (prices checked 2026-11-29)
   ---
   # How <name> is built
   The decision and why, in plain words (the screen above).
   ## The parts
   One row per part: what it does, the need it serves, test version, production version.
   ## Diagram
   A mermaid diagram of the parts and how data moves.
   ## Scaffold        (custom only)
   The official starter commands for each part, in order, and the `services.json` commands (dev, test, build, check).
   ## Growing it
   What to change at 10× and 100× the numbers above, and the signs that it's time.
   ```
   `parts:` (template stack only) lists which of the template's parts the product uses, from `db` (database and file storage), `auth` (sign-in), `payments`, `email`, `analytics`, `ratelimit`, `captcha`, or `none`. Product setup removes the rest, with their pages' lines, so nothing describes what the app doesn't have. A part not needed for the first version is left out: adding it later is a ticket.
7. **Existing code:** compare what's there with the needs. Recommend keep, extend (add the missing parts) or move (with the steps and the risk). Never rewrite working code without a yes.
   **Done check:** `node "${CLAUDE_PLUGIN_ROOT}/scripts/done.mjs" architecture --dir F`. Do what it lists; rerun.
8. **Close:** "Saved how <name> is built. Next: say **set it up**" (product setup, which uses this file), or for an existing product, "**spec it**".
