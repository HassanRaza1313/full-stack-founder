# Your studio (Full Stack Founder workspace)

Your private studio workspace: your ideas, portfolio, lessons and settings. The Full Stack Founder plugin reads it through the `STUDIO_DIR` environment variable, which setup set.

| Path | What it is |
|---|---|
| `studio.config.json` | Shared settings: this repo, your GitHub account, your domain, the demo limit |
| `studio.config.local.json` | This machine's folders (gitignored) |
| `ideas/<slug>/` | Research for ideas that don't have a product repo yet |
| `products/<slug>/product/` | The knowledge of a product kept here rather than in its own repo |
| `playbooks/` | Your own playbooks (copy a built-in one to start; say "run <playbook>") |
| `PORTFOLIO.md` | Written when you say "show the portfolio"; don't edit |
| `LEARNINGS.md` | Lessons across every project |

Ideas themselves are this repo's GitHub issues. Start with `/founder:ceo`.
