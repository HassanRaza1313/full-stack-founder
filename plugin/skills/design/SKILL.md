---
name: design
description: Design with Impeccable under the repo's studio rules. shape, build screens, generate variants to pick from, critique, audit, polish, document DESIGN.md.
argument-hint: "[shape | critique | audit | polish | document | generate <n> <element> | <any impeccable command>]"
disable-model-invocation: true
user-invocable: false
---

# /founder:design

Rules: `${CLAUDE_PLUGIN_ROOT}/references/journey.md` and the "Design" section of the engineering rules (the repo's `docs/engineering.md`, or `engineering.md` in the knowledge folder). Gate: `build`.

- **Product UI:** run the `impeccable` skill with the user's arguments. With no arguments, use `shape` if there's no real `DESIGN.md` yet; otherwise show Impeccable's menu.
- **Landing, marketing or portfolio pages:** use MengTo's `build-awwwards-quality-sites`.
- **Every UI change:** `no-ai-design-slop` is the quality gate.
- **Two tools, two surfaces:** Impeccable for the product's own screens, Meng To for marketing sites. Don't add other design skills.

**Order, every time:**
1. **Tokens:** colour, type, spacing and radius, written into `DESIGN.md` and the theme before any screen. Colours and type come from `brand/colours.md` and `brand/type.md` if they exist; otherwise offer 3 ranked palettes, then 3 type pairings, as `skills/brand/SKILL.md` does, and save the picks there.
2. **Components:** buttons, inputs, cards and the app shell, built from the tokens only (no one-off colours or sizes).
3. **Pages:** assembled from those components.
4. **Polish:** hover, focus and pressed states, motion (with a reduced-motion fallback), empty and error states, and a check at 390 px wide.

**Who does it:** Opus decides how it looks and judges the result; Sonnet builds what was decided. One agent per part, each in a fresh context so none re-reads the others' history:
- **A: direction and tokens** (`architect`, Opus): Impeccable's `shape`, the options for the founder to pick from, then the tokens in `DESIGN.md` and the theme.
- **B: components and pages** (`builder`, Sonnet): built from the tokens and the picked direction only.
- **C: polish** (`architect`, Opus, then `builder`): the architect runs `critique` and `audit` on the screenshots and writes a short fix list; the builder applies it.
- Each gets the spec, `DESIGN.md` and the files to change, and reads only the Impeccable files its part needs (its `SKILL.md` and the one reference that command names), never the whole reference folder.
- **About 25 actions each** (15 for the critique). Screenshots are saved to `.artifacts/` and at most two are looked at per agent; the rest are listed by path. Each replies in at most 10 lines.
- Why split: in a measured run, one Opus agent doing all four parts grew to 146k tokens a turn and used 5.5M, more than the build itself. Split, Opus still makes every design decision, without re-reading the building of it.

Then apply the studio rules:
- tokens live at `paths.tokens` in `services.json`; with none, keep them in `DESIGN.md` and the app's own theme file
- GSAP skills handle motion, each with a reduced-motion fallback
- WCAG 2.2 AA
- brand assets go to `paths.public` (the app's public or static folder) and the media folder's `Brand/`

Close with screenshots (Playwright CLI, 1440×900 and 390×844, saved to `.artifacts/`). Next: in a new chat, say "**build it**" (`/founder:build`).
