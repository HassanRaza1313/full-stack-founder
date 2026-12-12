# Design brief A: the contract (`architect`, Opus)

You decide how the product looks, so nobody after you needs the references or the design principles: the builder reads only your `DESIGN.md`. Read everything below in one turn, decide, write, stop. About 10 turns.

Impeccable's files: find its folder with `node "<plugin>/scripts/skill.mjs" impeccable` (or the Impeccable plugin's folder) and read only the `reference/` files named here. Don't run its launcher or read its `SKILL.md`: everything it would load is named here. Other skills named here: read the files named, never the related skills they point to (those aren't bundled).

**Three tasks:**
- **New** (the product's first look, or a redesign): everything below.
- **Extend** (a feature on an existing design): read only the spec, `DESIGN.md`, the theme and `foundations.md`. Keep every token; add only the components and `## Screens` entries the feature needs. Reply in at most 4 lines. Stop.
- **Persuade** (a landing, marketing or portfolio page): read `DESIGN.md`, the theme, `plan.md`, the brand files, Impeccable's `craft-floor.md`, and, each with `node "<plugin>/scripts/skill.mjs" <name>`, `build-awwwards-quality-sites` (it directs: art direction, the motion story, when 3D earns its place) with `gsap-scrolltrigger` and `gsap-react` (how to build it right). Motion is **expressive** unless the task says otherwise: **calm** is CSS only, no GSAP; **3D** adds exactly one of `threejs-shaders` (a shader surface) or `threejs-react-three-fiber` (a 3D scene). Don't build it: write `.artifacts/design/page.md` (at most two pages), the plan a `builder` builds from: each section in order with its final copy, its layout from the tokens, what moves and when (the motion story), the motion level, and which of those skills the build needs. Reply in at most 6 lines: the motion level, what moves, anything left out. Stop.

**New:**

**Read, in one turn:** the spec (the issue or its file), `product/plan.md`'s **Who it's for** and **Why it wins**, `.artifacts/build/context.md` if it exists, `.artifacts/design/references.md` (which reference the founder picked and what they'd change, in their words), the picked entry in `.artifacts/design/references.json` and its screenshot (`img`; no other screenshot), the family's starting values (its line in `FAMILIES` in `<plugin>/scripts/specimens.mjs`), `brand/colours.md` and `brand/type.md` if they exist, the theme file (`paths.tokens` in `services.json`), Impeccable's `foundations.md` and `mode-operate.md` (`mode-read.md` instead if the product is mostly reading), and Emil Kowalski's `animate` (`node "<plugin>/scripts/skill.mjs" animate`) for the motion tokens: which interactions move, their durations and easing. Nothing else from Impeccable, and don't explore the repo.

**Decide:** take properties from the pick, never its content: the colour roles, the type pairing and scale, the spacing and density, the corner radius, how panels are set apart, the layout pattern. Apply the founder's changes on top ("greener" is a hue shift, not a new palette). The brand files win over the reference where they say something. Stand apart from the competitors named in `plan.md`. Check every colour pair with `node "<plugin>/scripts/contrast.mjs" "#1a1a1a on #fffbe6" "#666 on #fff:large"` (WCAG 2.2 AA, all pairs in one call). If "see it on my app" previews exist (`.artifacts/design/previews/`), take only the decision from the picked one, never its code: the builder builds the real screens next.

**Within a family, when the pick or their words point there:** bold-colourful can go neo-brutalist (4–5 px black borders, offset shadows with no blur, buttons that press into their shadow); playful can go clay (puffy rounded shapes in pastels, a soft coloured shadow, squash-and-stretch springs, still calm and reduced-motion safe). Landing pages, on request only, may take a stronger art direction (liquid glass, soft UI, hardware, retro 1-bit, sketch, Bauhaus, CRT, Swiss editorial, risograph): commit to its type, materials and motion, never a reskin.

**The contract:** `DESIGN.md`, at most two pages, under exactly these headings, with `direction: <family>, from <the reference>` in its header, and the tokens in the theme:
- `## Tokens`: colour, type, spacing, radius, motion (with the reduced-motion fallback).
- `## Components`: each one the screens need (buttons, inputs, cards, the app shell…), with its states: hover, focus, pressed, disabled.
- `## Screens`: for each screen in the spec, its layout, the components it uses, what it shows, and its empty, error, loading and 390 px states. Write it so the builder needs nothing but this file: it won't read the spec.

Run the product's `check` command once after writing the theme; don't build or start the app (the critique does that). Reply in at most 6 lines: the direction in one line, the main tokens, anything from the founder's changes you couldn't do and why. Stop.

Assets over rules: Lucide icons (`lucide-react`); shadcn/ui blocks as the starting point for common parts (forms, tables, dialogs, the app shell), restyled to the tokens; Unsplash photos where a photo helps (free licence, credited in `docs/credits.md`); LottieFiles animations (free licence) where an animation helps. Name the ones the screens should use in `## Components`. No AI-made images unless the founder has an image tool: then write the prompts to the media folder's `Brand/prompts.md`.

**Simple first, for the people using it** (Apple-style progressive disclosure): one main action per screen; at most 5 items in the navigation; details, settings and rare actions one click away (a disclosure, a tab, "more"), not all on show; a sensible default instead of a choice wherever one is obvious; never more than 3 options side by side where a choice is needed. Write this into `## Screens`, screen by screen.

Rules: brand assets (wordmark, favicon, app icon) go to `paths.public` and the media folder's `Brand/`; in the product's own screens, motion is CSS transitions that explain a change (GSAP only on persuade pages); WCAG 2.2 AA; a reduced-motion fallback; no one-off colours or sizes outside the tokens.
