---
title: Idea to launched product, end to end
target: a product idea (starts from its current stage) or plain text for a new one
time: days to weeks; mostly unattended between your decisions
---
1. `/founder:idea add` (skip if the idea exists).
2. `/founder:check` (it captures the idea first). **Stop:** prove it (yours and the stronger version together, if there is one), build it anyway, or park.
3. `/founder:prove` (skipped if they chose "build it anyway", recorded in `decisions/`). **Stop:** your conversations. **Stop:** build it, change it, build it anyway, park it, or drop it.
4. How it's built (`skills/architecture`: a few plain questions, then one recommended setup with a free test version and the production cost). **Stop:** pick the setup. Then `/founder:setup-product <slug> "<name>"`: the name (from startup-design's brand phase, run here) and the private repo; the research moves in. **Stop:** confirm the name and the repo.
5. `/founder:spec mvp`, from Prove's first version. **Stop:** approve the spec.
6. `/founder:design`. **Stop:** pick a reference and say what you'd change; the rest of design runs in a `stage` agent (journey.md).
7. `/founder:build`, in this chat (its runner starts the agents). **Stop:** review and merge the PR.
8. `/founder:verify`, in a `stage` agent. Fix P1s with `/founder:build`, then continue.
9. `/founder:legal check`, fixing launch-blockers.
10. The brand and launch checklist (`skills/brand`): what to make, ticked for how it sells. **Stop:** tick what you want, then pick from 3 ranked options for each.
11. Playbook `showcase`. **Stop:** approve public pieces; you post.
12. Playbook `customer-test` on the live case study, then `/founder:listen` weekly until the graduation gate.
