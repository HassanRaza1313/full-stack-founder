---
name: brand
description: The brand and launch checklist, once the first version is built. One screen of everything marketing can make (name, positioning, voice, colours, type, logo, guidelines, social kit, launch pieces), with the right ones already ticked for how the product sells. The founder ticks or unticks; each picked item then comes as 3 ranked options (5 for names) with a recommended pick. Also used by setup (the name) and design (colours and type) when they need one piece.
argument-hint: "[item] [product]"
disable-model-invocation: true
user-invocable: false
---

# /founder:brand

Rules: `${CLAUDE_PLUGIN_ROOT}/references/journey.md` (especially **Speak plainly**), `knowledge.md`. Gate: `build` (the logo and social kit need `showcase`'s tools; ask for them just in time). Reads the brief, `plan.md` (who it's for, why it wins, price), the research on competitors (their names, colours and claims) and `.agents/product-marketing.md`.

## 1. The checklist

**Open:** "Your first version is built. Here's what I can make to launch it. I've ticked what fits a <sold through conversations | sold online to consumers | portfolio piece> product. Say **yes**, or change it: 'add the logo', 'drop the video'."

Show one checklist, two groups, with what's already decided marked done (the name from setup, colours and type from design) and offered as "change it":

- **Identity:** name · positioning (the one line that says who it's for and why it wins) · voice · colours · type · logo · a one-page brand guide · social kit (profile picture, banner, link preview image)
- **Launch:** landing page words · launch posts · a demo video · a case study · a dated launch plan · emails (waitlist and launch) · a 90-day marketing plan · a sales one-pager

**Ticked by default:**
- Sold through conversations (B2B): positioning, voice, landing page words, the sales one-pager, a case study, launch posts.
- Sold online to consumers: all of the above, plus colours, type, logo, the brand guide, social kit and the demo video.
- Portfolio piece: positioning, voice, case study, demo video, launch posts.

Voice is always ticked: every post, email and page is written in it.

## 2. Each picked item, in order

Items run in this order, because each builds on the one before: positioning → name → voice → colours → type → logo → brand guide → social kit → the launch pieces. Skip what isn't picked.

For each, show **3 options (5 for names), best first**, each in one or two lines with why it ranks there, then "**Pick: <the first>.** Say yes, pick another, or tell me what you'd change." One question at a time.

| Item | Ranked by | Done by | Saved |
|---|---|---|---|
| Positioning | fit with the evidence from Check and Prove, difference from competitors | `architect`, with the `product-marketing` skill | `.agents/product-marketing.md` |
| Name | says what it does; `.com` and `.app` free (`scripts/names.mjs`, one call for all five); no clash with a competitor or an app-store listing; a trademark search link for each | `builder`, with startup-design's naming part | `discovery/03-brand/naming.md` |
| Voice | fit with who it's for; examples of each in a real sentence | `builder` | `.agents/product-marketing.md` |
| Colours | stands apart from the competitors' colours; text passes WCAG 2.2 AA contrast; fits the voice | `builder`, with Impeccable's colour guidance | `brand/colours.md`, then the tokens (design) |
| Type | readable at small sizes; free licence (Google Fonts or similar); fits the voice | `builder` | `brand/type.md`, then the tokens |
| Logo | legible at 16 px; works in one colour; fits the name and colours | `builder` draws each as SVG: a wordmark, a wordmark with a simple mark, a monogram. For a pictorial symbol, it writes prompts for an image tool or a designer instead (`<media>/<Name>/Brand/prompts.md`) | `paths.public` and `<media>/<Name>/Brand/` |
| Brand guide | made from the picks, no extra questions | `builder` | `brand/guidelines.md`: logo use, colours with their codes, type, voice, do and don't, one page |
| Social kit | from the logo, colours and type | `builder`, HTML rendered with Playwright CLI | `<media>/<Name>/Brand/social/` |
| Launch pieces | as `/founder:market` and `/founder:sales assets` make them | those skills | where they save |

**Formats the kit reads:** `brand/colours.md` holds the pick only, one row per colour (`| <name> | #<hex> | <use> |`); the options go under a `## Options considered` heading or in `brand/colour-options.md`. `brand/type.md` has one line per role (`- **Headings**: <Font>`, `- **Body**: <Font>`) before its options.

Show each visual option as an image (Playwright CLI screenshot of a small HTML preview, in `.artifacts/brand/`), never as a description only.

## 3. The kit, any time

"**Show my brand kit**" (and at the end of every brand run): `node "${CLAUDE_PLUGIN_ROOT}/scripts/brandkit.mjs" --dir . --media "<media>/<Name>"` makes `brand/kit.html` from the files above, plus an image of it: show the image and say where the page is. "**Change the colours**" (or the logo, the type, the voice) reruns only that item of step 2, then the kit again; whatever depends on it (the tokens, the social kit) is listed for the founder's yes.

## 4. Close

`node "${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs" set "growth=brand kit <date> · <what's made>" --commit "Brand" --add <the brand files>`, then `Done · <what was made>`, `Saved: <links>`, then "Say **showcase it** to put it in front of people", or "**pause**".

**Rules:** no invented numbers, quotes or testimonials. Every option is the product's own, never a copy of a competitor's mark or name. The founder posts and sends everything.
