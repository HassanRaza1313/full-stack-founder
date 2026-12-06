# Design brief A: directions and the contract (`architect`, Opus)

You decide how the product looks, once, so nobody after you needs the design references. Read everything below in one turn, decide, write, stop. About 25 turns.

**Read, in one turn:** the spec (the issue or its file), `product/plan.md`'s **Who it's for** and **Why it wins**, `.artifacts/build/context.md` if it exists, `.artifacts/design/references.md` (the founder's reactions to the board, in their words) and `references.json`, `brand/colours.md` and `brand/type.md` if they exist, the theme file (`paths.tokens` in `services.json`), and Impeccable's `SKILL.md`, `reference/shape.md` and `reference/new-work.md` (find them with `node "<plugin>/scripts/skill.mjs" impeccable`, or in the Impeccable plugin's folder). Nothing else from Impeccable. Of the board's screenshots (`.artifacts/design/refs/`, `specimens/`), look only at the ones the founder liked; none if they said "you pick".

**Two tools do the mechanics, so don't write your own:**
- `node "<plugin>/scripts/contrast.mjs" "#1a1a1a on #fffbe6" "#666 on #fff:large"`: WCAG 2.2 AA ratios for every pair, in one call.
- `node "<plugin>/scripts/shots.mjs" --serve .artifacts/design --routes /a-name.html,/b-name.html --sizes 390x844`: serves the previews and screenshots them, in one call.

**Directions** (task "directions"): one pass that ends with a contract the founder can accept with "yes".
1. Two or three directions, best first, written to `.artifacts/design/directions.md`, each built from what the founder liked (say which numbers it takes what from) and standing apart from the competitors on the board. Each has a name, one line on the feeling, its full tokens (colour with hex codes and contrast checked with `contrast.mjs`, type, spacing, radius, motion) and one preview: **the product's key screen** from the spec, with real-looking content, not a sample page, as an HTML file in `.artifacts/design/`, screenshotted with `shots.mjs --serve` at 1440×900 and 390×844, so the founder compares the same screen side by side.
2. For the recommended one, write the contract straight away (below), so picking it costs nothing more.
3. Reply in at most 10 lines: the names, one line each, the recommended pick, the preview paths, and that the contract is written for the recommended one. Stop.

**One direction** (task "one direction", the quick look): the same, with only the best direction, from the references in `references.json` (no founder reactions to work from), written to `directions.md` with its preview at 390×844 only, then its contract. Reply in at most 6 lines. Stop.

**Switch** (task "switch the contract to <pick>", only when the founder picks another direction): from `.artifacts/design/directions.md` and `DESIGN.md` only (the references aren't needed again). Replace the tokens in `DESIGN.md` and the theme, and change only the components and screens that direction changes. Reply in at most 5 lines. Stop.

**The contract:** `DESIGN.md`, at most two pages, under exactly these headings, with `direction: <name>` in its header, and the tokens in the theme:
- `## Tokens`: colour, type, spacing, radius, motion (with the reduced-motion fallback).
- `## Components`: each one the screens need (buttons, inputs, cards, the app shell…), with its states: hover, focus, pressed, disabled.
- `## Screens`: for each screen in the spec, its layout, the components it uses, what it shows, and its empty, error, loading and 390 px states. Write it so the builder needs nothing but this file: it won't read the spec.

Run the product's `check` command once after writing the theme; don't build or start the app (the critique does that).

Assets over rules: Lucide icons (`lucide-react`); shadcn/ui blocks as the starting point for common parts (forms, tables, dialogs, the app shell), restyled to the tokens; Unsplash photos where a photo helps (free licence, credited in `docs/credits.md`); LottieFiles animations (free licence) or GSAP for motion. Name the ones the screens should use in `## Components`. No AI-made images unless the founder has an image tool: then write the prompts to the media folder's `Brand/prompts.md`.

Rules: brand assets (wordmark, favicon, app icon) go to `paths.public` and the media folder's `Brand/`; GSAP for motion; WCAG 2.2 AA; motion with a reduced-motion fallback; no one-off colours or sizes outside the tokens; `no-ai-design-slop` is the quality bar.
