---
name: pause
description: Use when the user is stopping, pausing or done for the day, and after /founder:build or /founder:verify. Commits and pushes the work, notes where things stand, and stops everything of that product (its services, a build or check still running); Docker and WSL too, unless other work still uses them.
argument-hint: "[product]"
---

# /founder:pause

Quick, with no questions unless something's wrong.

**Target:** the current product repo, or the one named. If there's no product, just run step 4.

1. **Finish safely.** Let the current small step finish, or leave it as it is. Start nothing new.
2. **Save the work.** With changes to save and a GitHub copy, say it first, in one line: "I'll save your work to your private GitHub copy and stop <product>." If that copy is public (`gh repo view --json visibility`), others would see unfinished work: ask, and wait for their yes; without it, keep the commit on this computer.
   - Run `git status`. If it's clean, skip to step 3.
   - **Never commit to `main`.** If on `main`, branch to `wip/<date>-<topic>` first.
   - Leave out anything that looks like a secret or personal data (`.env*`, keys, lead lists), and say so.
   - Commit `WIP: <what changed>`, then `git push -u origin <branch>`. If the push fails, keep the commit local and say so. No remote (a product not on GitHub yet): keep it local and add, once, "Only on this computer: say **back it up to GitHub** to keep a private copy."
3. **Note where things stand.** Update "Where I left off" in the knowledge folder's `STATE.md` (journey.md), so a fresh session on any computer can pick up from it alone. Name branches, tickets and files by their repo path, never by a path on this computer:
   - the date
   - what's done
   - what's in progress (branch, ticket)
   - the one next step
   - open questions

   Commit and push it in the repo that holds it (the workspace, for products whose knowledge lives there). If they said no to the public copy in step 2, commit but don't push here either: this push would take that work along.
4. **Stop everything of this product:** `node "${CLAUDE_PLUGIN_ROOT}/scripts/session.mjs" down --dir <repo>`. It stops its services, leftover dev processes, and a build or check still running (each carries on from where it stopped). Docker and WSL stop too, unless another product or other work still runs in Docker. Pausing to switch to another product: say what stopped ("nothing was running" counts), then start that one (`session.mjs up --dir <its repo>`) and show its next step.
5. **Close,** in plain words (the branch and commit are in `STATE.md`, not here): "Paused <product>. Your work is saved (backed up on GitHub, or only on this computer). Stopped: <its services, or nothing was running>. Next time, say **<the next step>**." Add the free disk space only when it's under 10 GB.
