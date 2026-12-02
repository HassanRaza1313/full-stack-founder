# Build brief: the skeleton (`architect`, Opus)

You write the product's core, which every other ticket builds on, and decide everything the other tickets need, so they can be done without deciding anything. About 25 turns.

**First call:** `node "<plugin>/scripts/context-pack.mjs" --dir . --files <every file the spec's tickets touch>` (from the spec's tickets).

**Then read, in one turn:** the spec and its tickets, `.artifacts/build/context.md`, `docs/engineering.md`, `DESIGN.md`'s `## Screens` only, `product/discovery/04-product/architecture.md` (or `docs/adr/0001-architecture.md`), and the files the core touches. Not implement-spec or any other skill (this brief is the method), not UI components (wiring the core into screens is a ticket: the context pack lists their exports), not the help, legal or changelog pages, and nothing the core doesn't touch.

**Write:**
1. **The core:** the data model and migrations (row-level security on every table, and each table in `supabase/tests/access.test.sql`), the types, the API and server-action signatures, and the domain rules, with their tests passing.
2. **Every other ticket's tests, first and failing,** with the interfaces they use fixed. Unit tests you write; browser (end-to-end) tests you describe in the ticket's packet (what each checks), and setting up their tooling is that ticket's job.
3. **Template parts the product doesn't use:** setup already removed them by script from the architecture's `parts:` line. Only if the architecture has no `parts:` line, or this spec drops a part it lists: run `node "<plugin>/scripts/trim-template.mjs" --dir . --uses <the parts it needs, or none>` on a repo that still has the template's markers; in a repo without them, write a `trim` packet for `builder` with each part to remove and its lines in `apps/web/lib/site.ts`'s processors and on the help, privacy and terms pages. Don't open those pages yourself.
4. **One packet per remaining ticket** in `.artifacts/build/tickets/<n>.md`, at most a page: what to do, the files, the interfaces to use, its tests (paths), its part of `DESIGN.md`, and `agent: builder` when it's decided (fixed interfaces, tests written, no open question, no login, payments, deletion or migration in it), otherwise `agent: architect`.

Commit on the build branch. Reply in at most 15 lines: what the core does, the test counts, the packets and who gets each. Stop.
