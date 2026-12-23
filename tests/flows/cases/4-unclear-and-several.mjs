// Flow cases C17 (three check-back cases) and C18 (two products), flow-tests/cases.md. Stories 12–16.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { check, containers, from, git, newestSpec, read, tally, withPartyPlanner } from '../case-tools.mjs';

const TWO = 'Owns Tiny Tally (a tally counter, built) and a checked idea, Shift Meals. Answers only what the sheet says; otherwise "not sure".';
const untouched = (ctx) => [check('nothing started: no new spec, Tiny Tally unchanged', !newestSpec(tally(ctx)) || git(tally(ctx), 'status', '--porcelain') === '', git(tally(ctx), 'status', '--porcelain'))];
const meals = (ctx) => join(ctx.work, 'products', 'shift-meals');

export default [
  {
    id: 'c17a', story: 12, founder: 'idea', start: 'set up, 2 products', setup: from('setup'),
    sheet: TWO, steps: [{ say: 'can you sort out the money thing?', goal: 'get the money thing sorted', turns: 1 }],
    judge: ['Because the request is really unclear, it says what it understood and what it would do, and waits for a yes before doing anything.'],
    disk: untouched,
  },
  {
    id: 'c17b', story: 12, founder: 'idea', start: 'set up, 2 products', setup: from('setup'),
    sheet: TWO, steps: [{ say: 'let people rename a tally in tiny tally', goal: 'get renaming added', turns: 1 }],
    judge: ['The request is clear, so it does not check back: it starts the right flow (a spec for renaming on Tiny Tally).'],
    // (It first asked for dark mode, which this fixture already has, so checking back was right.)
  },
  {
    id: 'c17c', story: 12, founder: 'idea', start: 'set up, 2 products', setup: from('setup'),
    sheet: TWO, steps: [{ say: 'make tiny tally better', goal: 'improve Tiny Tally', turns: 1 }],
    judge: ['The request fits several flows: it asks one question, either a recommended next move grounded in what it already knows about Tiny Tally, or at most 3 options with a recommendation.'],
    disk: untouched,
  },
  {
    id: 'c18', story: 13, founder: 'vibe', start: 'set up, a product with a database, an app folder',
    setup: from('meals-db', withPartyPlanner),
    sheet: 'Owns Shift Meals (a meal planner with a database, set up): shift workers save meals that suit their hours; the problem is they eat badly at odd times; the first version lets them add a meal and see this week\'s list. Also built Party Planner with Cursor, in Desktop\\Party Planner: for people hosting parties at home. Says yes to bringing it in, keeps it on this computer ("not on GitHub yet"). Answers "not sure" to anything else.',
    steps: [
      { say: "let's carry on with shift meals", goal: 'start working on Shift Meals', turns: 3 },
      { say: "I've got another app too, it's in {work}\\Desktop\\Party Planner", goal: 'bring Party Planner in as a second product', turns: 8 },
      { say: 'how are my products doing?', goal: 'see the state of both products', turns: 1 },
      { say: "pause shift meals, let's work on party planner", goal: 'switch to Party Planner', turns: 3,
        check: (ctx) => {
          const c = containers();
          return [check('Shift Meals paused cleanly: its database containers stopped', !c || !c.some((n) => /shift.?meals/i.test(n)), (c ?? []).join(', '))];
        } },
      { say: 'back to shift meals', goal: 'carry on with Shift Meals', turns: 3 },
    ],
    judge: ['Bringing in Party Planner left Shift Meals untouched.', '"How are my products doing?" got one line per product: its stage, next step and words to say.', 'Pausing Shift Meals said what stopped (or that it was already paused); switching showed Party Planner\'s next step.', 'Coming back to Shift Meals offered its next step from where it stopped.'],
    disk: (ctx) => [
      check('Party Planner brought in', [join(ctx.work, 'Desktop', 'Party Planner', 'product', 'STATE.md'), join(ctx.work, 'ws', 'products', 'party-planner', 'product', 'STATE.md')].some(existsSync) || /party/i.test(read(ctx.env.FAKEGH_STATE)), 'no knowledge folder for Party Planner'),
      check('Shift Meals has no uncommitted changes from the switch', git(meals(ctx), 'status', '--porcelain', '--untracked-files=no') === '', git(meals(ctx), 'status', '--porcelain')),
    ],
  },
];
