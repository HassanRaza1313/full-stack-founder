---
name: setup-product
description: Turn a ready idea into a product repo. Scaffold, template, GitHub repo, labels, media folders, research moved in; then brief, roadmap, starting backlog, Pocock setup, Content log.
argument-hint: "<slug> \"<Product Name>\""
disable-model-invocation: true
user-invocable: false
---

# /founder:setup-product

Rules: `${CLAUDE_PLUGIN_ROOT}/references/journey.md`. Gate: `build`. Usually offered by `/founder:prove` when the founder says "build it".

0. **How it's built first:** no `04-product/architecture.md` in the idea folder yet → follow `${CLAUDE_PLUGIN_ROOT}/skills/architecture/SKILL.md`, then come back. Its `stack:` line decides what the script makes: the studio's web template, or (`custom`) only the studio's files, ready for the chosen stack.
1. **Confirm:** the name. If there's no `03-brand/naming.md` yet, write it first as `skills/brand/SKILL.md` does for the name: 5 names, best first, each with `.com`/`.app` availability (`node "${CLAUDE_PLUGIN_ROOT}/scripts/names.mjs" "<name>" … --tlds com,app`, one call for all five), clashes with competitors and app-store listings, and a trademark search link, then a pick. Suggest the pick. Preview what happens: a private repo `<owner>/<name>` is created (recommended: a backup, and every later step can use it), the research moves in, and the media folder is renamed. "Not on GitHub yet" is fine: add `--no-repo`, and say the code stays on this computer only until they say **back it up to GitHub**.
2. **Script** (several minutes). Run it in the background and wait for it once, with one command that returns when it exits; never check on it repeatedly. It does every setup chore itself (scaffold, install, repo, labels, the move, the first commit): never redo a step of it by hand. If it fails, report the step and stop:
   ```
   node "${CLAUDE_PLUGIN_ROOT}/scripts/setup-product.mjs" --slug <slug> --name "<Product Name>"
   ```
   Cut off before it finished (closed, power cut): the same command starts over and keeps the half-made folder beside it; tell the founder where. It stopped while saving to GitHub, or the check for passwords stopped it: the product is safe on this computer; fix what it names, then run it with `--publish`, which finishes everything that was left. Never delete half-made work without asking.
3. **Finish in the new repo:**
   0. **Custom stack only:** one `builder` scaffolds the stack (the ADR already decided it; after two failed tries, `architect` takes over) from `docs/adr/0001-architecture.md` (its **Scaffold** section, with each part's official starter), then fills `product/services.json` (`services`, `commands`, `paths`), adds a CI workflow that runs its check and tests, and rewrites the stack-specific parts of `CLAUDE.md` and `docs/engineering.md` for it. Tests pass before the first commit. Then carry straight on with 1 to 8 below: they're part of setup, not a separate step.
   1. **Brief:** the `product-marketing` skill, on `product/plan.md` (and `product/discovery/` only for what the plan links) → `.agents/product-marketing.md`.
   2. **Roadmap:** `product/roadmap.md` from `product/plan.md`'s **The first version** (Now) and its **Out, for now** list and `feature-prioritization.md` (Next, Later).
   3. **Backlog** (show the list once before creating anything):
      - each roadmap item → `type:idea, status:validated, source:discovery`, with `impact confidence ease score evidence updated`
      - deferred variants and the council's expansion ideas → `status:new`
   4. **Pocock setup:** follow `setup-matt-pocock-skills`, loaded with `node "${CLAUDE_PLUGIN_ROOT}/scripts/skill.mjs" setup-matt-pocock-skills`. Choose the GitHub tracker, triage labels and single-context docs.
   5. **`product-metrics.md`:** the targets and graduation thresholds from discovery.
   6. **`services.json`:** empty it if the product has no database, so Docker never starts for it.
   6b. **The product's verification skill:** `node "${CLAUDE_PLUGIN_ROOT}/scripts/verify-skill.mjs" --dir . --force` (after `services.json` has its commands), then `node "${CLAUDE_PLUGIN_ROOT}/scripts/app-check.mjs" --label setup` once for a web product: BLOCKED or ISSUES on a fresh template is a setup bug to fix now, not later.
   7. **`Content log` Sheet** in the media folder, with columns `date, campaign, channel, asset path, post URL, impressions, reactions, comments, clicks, signups, notes`. Use the Sheets connector, otherwise an `.xlsx`. Link it in `STATE.md`.
   8. **Commit and push** `Add brief, roadmap and backlog`. The repo stays private until `/founder:showcase`.
4. **Next:** the spec (`skills/spec/SKILL.md`), carrying on in this chat, in the product's folder. Stop any time with `/founder:pause`.

**"Back it up to GitHub"** (a product set up with `--no-repo`): `setup-product.mjs --slug <slug> --name "<Product Name>" --publish`. It checks for secrets first, creates the private repo, pushes, and adds the labels. Then do the steps of 3 that need GitHub and were skipped (the backlog issues, the Pocock tracker).

**No repo yet** (`--no-repo`): in step 3 skip what needs GitHub (backlog issues: keep the list in `product/roadmap.md`; the Pocock tracker: local markdown) and commit without pushing.

**Template test:** `--local --out <scratch>` scaffolds only (about 700 MB). Put it on a roomy drive and delete it afterwards.
