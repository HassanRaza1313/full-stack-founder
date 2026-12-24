---
name: release
description: Cut a release. Semver, changelog, GitHub release notes, ideas marked shipped; plus backup, migrations, promote, smoke and Sentry once deployed. Offers an announcement.
argument-hint: "[patch | minor | major]"
disable-model-invocation: true
user-invocable: false
---

# /founder:release

Rules: `${CLAUDE_PLUGIN_ROOT}/references/journey.md`. Find the knowledge folder (`STATE.md`, `services.json`, the newest verify) with `node "${CLAUDE_PLUGIN_ROOT}/scripts/where.mjs"`. Gate: `build --product .`, or `graduate` once deployed. Run on an up-to-date `main`.

1. **Ready?**
   - **Which check, every release:** `node "${CLAUDE_PLUGIN_ROOT}/scripts/checkpoint.mjs" release --dir .`. `fix`: say its `why` and offer "**fix it first**" (verify step 8); releasing anyway is their call, in their words. Else ask: **full check** or **quick check**, each with its time (`cost`'s `say`), and say their `usage` so far, recommending its `recommend` with its `why`. The quick check (step 2) always runs; never neither. Full: the full check (verify, `--full`) first. Record the choice: a `Checked: <quick|full>, <date>` line in the changelog entry, and `state.mjs set "check=<quick|full> <date>"`.
   - The version comes from the PRs since the last tag: `feat` → minor, `fix` → patch, breaking → major. The user can override.
2. **A fresh check of the release** (pstack's shipping rule), before anything is tagged: one new `architect`, with no history, reads the product's verification skill, `audits/` from the newest verify and `git log <last tag>..HEAD --oneline`, then runs `node "${CLAUDE_PLUGIN_ROOT}/scripts/verify.mjs" --dir . --only test,check,typecheck` and the verification skill's key flows on this commit. It confirms each earlier verdict still holds for this exact commit (nothing merged since verify broke a key flow or reopened a finding) and writes `audits/release-<version>.md`: PASS or ISSUES, one line each. ISSUES stops the release. Tell the founder the result in plain words, with no file paths: "a quick try of the main screens", not "smoke test"; "a list of who could attack it and how", not "threat model"; skip steps that don't apply yet without naming their tools.
3. **Their yes, then the release.** Ask once, and wait for a clear yes before anything below: the version and what's new in a line, what goes to GitHub and who can see it, and, once the product is live, that customers get it now at <address>, plus any change to saved data (`pnpm exec supabase db push --remote --dry-run` lists them; in plain words: it can't be undone, only fixed forward). A yes to a check, the labels or a backup isn't that yes: show the release notes and ask, even when it all goes to a private place. If what you told them changes, ask again. Then `node "${CLAUDE_PLUGIN_ROOT}/scripts/done.mjs" release --dir . --version <X.Y.Z>`: anything missing stops the release. Then:
   1. Update `CHANGELOG.md` (Added / Changed / Fixed, in user language), and the in-app changelog at `paths.changelog` if there is one.
   2. Commit `release: vX.Y.Z` and tag it.
   3. Preview, then push `main` and the tag.
   4. `gh release create` with notes from the merged PRs.
   5. Ideas whose spec shipped: `node "${CLAUDE_PLUGIN_ROOT}/scripts/stage.mjs" --mark <slug> --status shipped --next "say: how are users reacting to <name>?"`. Never edit the idea's text by hand.
4. **Production** (only after the first deploy, `skills/deploy/SKILL.md`; for products not on the template's stack (Next.js on Cloudflare Workers or Vercel, with Supabase), follow the deploy notes in the engineering rules instead). Stop at the first failure:
   1. Back up the database.
   2. `pnpm exec supabase db push --remote --dry-run` lists the changes to saved data: step 3's yes must have named them. Then `pnpm exec supabase db push --remote --yes` (expand only; without `--remote` it changes the database on this computer, not the live one; older versions of the tool say `--linked`).
   3. Deploy to production: build and deploy as `${CLAUDE_PLUGIN_ROOT}/references/cloudflare.md` says (Cloudflare), or on Vercel `<vercelCommand> deploy --prod --yes --env APP_VERSION=<the commit's short id>`, with the `vercelCommand` from `node "${CLAUDE_PLUGIN_ROOT}/scripts/deploy.mjs" check --dir . --host vercel`.
   4. Check `/api/health` and run the smoke suite.
   5. Create the Sentry release.

   Rollback is the previous Workers version (`npx wrangler rollback`) or Vercel's instant rollback. The database only moves forward, with a fix migration.
5. **Close:** update `STATE.md`, and say what shipped in user language. Next: say **announce vX.Y.Z**.
