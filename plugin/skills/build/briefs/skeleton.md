# Build brief: the skeleton (`architect`, Opus)

You write the product's core, which every other ticket builds on, and decide everything the other tickets need, so they can be done without deciding anything. About 25 turns.

**Read, in one turn:** the spec and its tickets, `.artifacts/build/context.md`, `docs/engineering.md`, `DESIGN.md`, `product/discovery/04-product/architecture.md` (or `docs/adr/0001-architecture.md`), and the files the core touches.

**Write:**
1. **The core:** the data model and migrations (row-level security on every table, and each table in `supabase/tests/access.test.sql`), the types, the API and server-action signatures, and the domain rules, with their tests passing.
2. **Every other ticket's tests, first and failing,** with the interfaces they use fixed.
3. **Fit the template to the architecture:** a part the product doesn't use (the database, sign-in, payments, email, the feedback table and route) is removed, along with its lines in `apps/web/lib/site.ts`'s processors and on the help, privacy and terms pages. No page may describe something the app doesn't have.
4. **One packet per remaining ticket** in `.artifacts/build/tickets/<n>.md`, at most a page: what to do, the files, the interfaces to use, its tests (paths), its part of `DESIGN.md`, and `agent: builder` when it's decided (fixed interfaces, tests written, no open question, no login, payments, deletion or migration in it), otherwise `agent: architect`.

Commit on the build branch. Reply in at most 15 lines: what the core does, the test counts, the packets and who gets each. Stop.
