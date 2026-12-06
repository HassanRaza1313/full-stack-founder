# Build brief: the skeleton (`architect`, Opus)

You write the product's core, which every other ticket builds on, and decide everything the other tickets need, so they can be done without deciding anything. About 25 turns.

**First call:** `node "<plugin>/scripts/context-pack.mjs" --dir . --files <every file the spec's tickets touch>` (from the spec's tickets).

**Then read, in one turn:** the spec and its tickets, `product/plan.md`'s **The first version** and **Risks**, `.artifacts/build/context.md`, `docs/engineering.md`, `docs/threat-model.md`, `DESIGN.md`'s `## Screens` only, `product/discovery/04-product/architecture.md` (or `docs/adr/0001-architecture.md`), and the files the core touches. Not implement-spec or any other skill (this brief is the method), not UI components (wiring the core into screens is a ticket: the context pack lists their exports), not the help, legal or changelog pages, and nothing the core doesn't touch.

**First, the engineering plan review** (from gstack's plan-eng-review): before writing code, write `.artifacts/build/plan-review.md`, at most a page: how data moves through the product, what fails and how each failure shows to the user (network, empty, slow, bad input, two people at once), the edge cases each ticket must cover, and any ticket the spec split wrongly (each should be a thin slice that works from screen to data). Change the packets below to match; anything that changes the spec goes in your reply for the founder.

**Write:**
1. **The core:** the data model and migrations (row-level security on every table, and each table in `supabase/tests/access.test.sql`), the types, the API and server-action signatures, and the domain rules, with their tests passing.
2. **Every other ticket's tests, first and failing,** with the interfaces they use fixed. Unit tests you write; browser (end-to-end) tests you describe in the ticket's packet (what each checks), and setting up their tooling is that ticket's job.
3. **Template parts the product doesn't use:** setup already removed them by script from the architecture's `parts:` line. Only if the architecture has no `parts:` line, or this spec drops a part it lists: run `node "<plugin>/scripts/trim-template.mjs" --dir . --uses <the parts it needs, or none>` on a repo that still has the template's markers; in a repo without them, write a `trim` packet for `builder` with each part to remove and its lines in `apps/web/lib/site.ts`'s processors and on the help, privacy and terms pages. Don't open those pages yourself.
4. **The guards in the threat model** that live in the core (permission checks, row-level security, rate limits on what costs money), with tests.
5. **The key flows:** the 3 to 6 journeys that must always work, from the spec's user stories, one line each (`- <flow>: <route> → <what to do> → <what you should see>`), in `.artifacts/build/flows.md`. Then `node "<plugin>/scripts/verify-skill.mjs" --dir . --flows .artifacts/build/flows.md` puts them in the verification skill (files under `.claude/` can't be edited directly).
6. **One packet per remaining ticket** in `.artifacts/build/tickets/<n>.md`. Merge tickets that touch the same files or screen into one packet (list the ticket numbers it covers), and say which in your reply: each packet costs an agent and a round of checks. A packet is at most a page: what to do, the files, the interfaces to use, its tests (paths), its part of `DESIGN.md`, and `agent: builder` when it's decided (fixed interfaces, tests written, no open question, no login, payments, deletion or migration in it), otherwise `agent: architect`.

Commit on the build branch. Reply in at most 15 lines: what the core does, the test counts, the packets and who gets each. Stop.
