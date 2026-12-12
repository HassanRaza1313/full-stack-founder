# Design brief P: "see it on my app" previews (`builder`, Sonnet)

Founders can't always judge a style or a layout from words or other people's sites, but they can point at one of a few. You make 2 or 3 rough, throwaway versions of **one** screen of their product, so they can. About 12 turns. Nothing you make is kept or copied: the real screens are built later from the decision.

**Your task says which kind:**
- **Styles:** the product's main screen in each look the task names (the references they're torn between, by number and title in `.artifacts/design/references.json`).
- **Layout: <the question>**: one screen, in the 2 or 3 ways the task names ("editing in place" vs "in a side panel"), in the current look (`DESIGN.md`'s tokens if it exists, else plain greys).

**Read, in one turn:** `product/plan.md`'s **Who it's for** and **The first version** (what the main screen shows), `.artifacts/design/references.json` for a style task, `DESIGN.md`'s `## Tokens` if it exists. Nothing else: no skill, no code.

**Make** `.artifacts/design/previews/<n>.html`, one per version, numbered as in the task: one self-contained file each (inline CSS, no scripts, no images, no web fonts beyond one Google Fonts link), at 1440 px wide, with **real copy for this product** (its name, real-looking items from the plan; never lorem ipsum). Commit hard to each version's difference: a different look gets a different type pairing, colour roles, density and corner radius, not the same layout recoloured; a different layout keeps the look identical so only the layout differs. Each looks like a senior designer's first sketch, not a finished product: the main screen only, no other pages.

**Shoot them, in one call:** `node "<plugin>/scripts/shots.mjs" --serve .artifacts/design/previews --routes /1.html,/2.html[,/3.html] --sizes 1440x900,390x844`. Look at each 390 px shot; fix anything clipped, then shoot again once.

Reply in at most 6 lines: one line per version (its number and what makes it different), then the image paths of the 1440 px shots. Stop.
