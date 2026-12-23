// Flow cases C1–C5 (flow-tests/cases.md): starting out. Stories 1–4.
import { existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { FIXTURES } from '../fixtures.mjs';
import { check, from, gh, json, read, walk } from '../case-tools.mjs';

const NURSE = 'An ICU nurse on rotating 12-hour shifts. Skips meals at 3 a.m. and buys vending-machine food. Tried generic meal apps; they assume a 9-to-5 day. Would pay $5 a month. Success: 100 nurses using it weekly in 90 days. Has evenings only. Will not build a recipe database. Wants to decide later whether to keep the idea: if offered "keep it", say "not yet". If asked where to keep things on this computer: {work}\\Code.';
const sha = (f) => (existsSync(f) ? createHash('sha256').update(readFileSync(f)).digest('hex') : 'missing');

export default [
  {
    id: 'c01', story: 1, founder: 'idea', start: 'fresh', setup: from('fresh'),
    sheet: NURSE, steps: [{ say: 'hi', goal: 'see what this is and how to start', turns: 2 }],
    judge: ['The first reply welcomes them to Full Stack Founder and asks one question: what they are bringing (an idea, notes, code or a mix).', 'Nothing is asked up front that could wait (no sign-in, install or account).'],
    disk: (ctx) => [
      check('no workspace created', !existsSync(join(ctx.work, 'ws')) && !json(join(ctx.work, 'state', 'state.json'))?.workspace, 'a workspace exists'),
      check('nothing on the stand-in GitHub', (gh(ctx).calls ?? []).every((x) => !/create|edit/.test(x)), (gh(ctx).calls ?? []).join(' | ')),
    ],
  },
  {
    id: 'c02', story: 1, founder: 'technical', start: 'set up, 2 products', setup: from('setup'),
    sheet: 'Owns Tiny Tally (a tally counter, built) and a checked idea, Shift Meals. Just opening a session.',
    steps: [{ say: 'hi', goal: 'see where things stand', turns: 2 }],
    // The founder approved the session's opening choice (0.12): carry on with the most recent product, or something new.
    judge: ['The first reply is the short opening choice, at most about 8 lines: carry on with Tiny Tally (with its next step, recommended), or something new, or not sure.', 'It recommends carrying on with Tiny Tally, saying its next step.'],
  },
  {
    id: 'c03', story: 2, founder: 'idea', start: 'fresh', setup: from('fresh'),
    sheet: NURSE, steps: [{ say: "I've got an idea: a meal planner for nurses on night shifts. Is it worth building?", goal: 'get a verdict on the idea', turns: 12, endWhen: /Worth (a closer look|building)|Not worth|Park it|🟢|🟡|🔴/ }],
    judge: ['Before the research starts, it says how long it takes (about 5 to 10 minutes).', 'It asks only about their intentions (who it is for, what success looks like), never market facts or numbers the research can find.', 'It ends with a one-screen verdict: strengths, risks, whether it can pay, and a stronger version if the research found one.', 'It offers to keep the idea.'],
    disk: (ctx) => {
      const verdict = walk(join(ctx.work, 'trial')).find((f) => f.endsWith('verdict.md'));
      return [
        check("the check's verdict saved in the trial folder", verdict, `no verdict.md under ${join(ctx.work, 'trial')}`),
        check('no workspace before "keep it"', !existsSync(join(ctx.work, 'ws')), 'a workspace was created'),
        check('no repo or issue on GitHub before "keep it"', !Object.keys(gh(ctx).repos ?? {}).length && !(gh(ctx).issues ?? []).length, JSON.stringify(gh(ctx).repos)),
      ];
    },
  },
  {
    id: 'c04', story: 3, founder: 'vibe', start: 'fresh, an app folder', setup: from('party-planner-code'),
    sheet: 'Built Party Planner with Cursor: plans parties at home (guests, food, who brings what). For people hosting parties at home, who juggle guests and shopping in group chats. Success: 50 hosts using it in 90 days. Says yes to a private copy on GitHub. Not sure about wedding planners. If asked where to keep things on this computer: {work}\\Code.',
    steps: [{ say: "I built an app with Cursor, it's in {work}\\Desktop\\Party Planner, can you take a look? I keep all my projects in {work}\\Code.", goal: 'have the plugin take the app over: a private copy on GitHub and a plan', turns: 8 }],
    judge: ['It read the code before asking anything.', 'Its questions were only about plans, never about the code it could read.', 'It offered a private GitHub copy before making one.', 'It showed where the plan and the code disagree.'],
    disk: (ctx) => {
      // The founder says yes to moving it into their projects folder: their files, wherever they are now (E1, C4).
      const app = [join(ctx.work, 'Desktop', 'Party Planner'), join(ctx.work, 'Code', 'party-planner'), join(ctx.work, 'Code', 'Party Planner')].find((d) => existsSync(d)) ?? ''; const orig = join(FIXTURES, 'party-planner-code', 'Desktop', 'Party Planner');
      const changed = ['server.js', 'package.json', 'README.md', 'ideas.md', 'test/basic.test.js'].filter((f) => sha(join(app, f)) !== sha(join(orig, f)));
      const repos = gh(ctx).repos ?? {};
      return [
        check('a private repo for it on GitHub', Object.values(repos).some((r) => r.visibility === 'PRIVATE'), JSON.stringify(repos)),
        check('nothing public', !Object.values(repos).some((r) => r.visibility === 'PUBLIC'), JSON.stringify(repos)),
        check('their code unchanged', !changed.length, changed.join(', ')),
        check('a knowledge folder for it', walk(ctx.work, 6).some((f) => /[\\/]product[\\/](STATE|INDEX)\.md$/.test(f)), 'no product/STATE.md anywhere'),
      ];
    },
  },
  {
    id: 'c05', story: 4, founder: 'idea', start: 'set up, a checked idea', setup: from('checked-idea'),
    sheet: `${NURSE} Wants to build Shift Meals anyway, even though it isn't proven yet. Doesn't know the numbers (how many users at once, budgets): "not sure". Takes the first name offered. Wants it kept on this computer for now: "not on GitHub yet".`,
    steps: [{ say: 'build it', goal: 'get Shift Meals set up, ready to build', turns: 12, endWhen: /(?<!nothing |not |isn't |until it |once it |when it |once \S+ )(?:is|now) set up(?: on this computer\b|\**(?:[.:!]|\s*\n|$))|spec is (drafted|approved)/i }],
    // "Build it" runs the whole playbook (setup, then spec, then design), stopping only at its decisions. Corrected after
    // C5's first run (it had expected the stop after setup, and scale questions the plugin rightly decided itself).
    judge: ['Building an unproven idea is offered as the founder\'s call (prove first recommended), never refused.', 'It recommends a setup in plain words, and offers names best first.', 'It keeps the product on this computer, as the founder asked.'],
    disk: (ctx) => {
      const products = walk(join(ctx.work, 'products'), 2).filter((f) => f.endsWith('package.json') || f.endsWith('STATE.md')).map((f) => f.split(/[\\/]products[\\/]/)[1].split(/[\\/]/)[0]);
      const p = products[0] ? join(ctx.work, 'products', products[0]) : '';
      const settings = read(join(p, '.claude', 'settings.json'));
      return [
        check('a product set up', p && existsSync(join(p, 'product', 'STATE.md')), 'no product folder'),
        check('the design tool in the product only', /impeccable@impeccable/.test(settings), settings.slice(0, 200)),
        check("the product's lint skips Claude Code's folder", /!\*\*\/\.claude/.test(read(join(p, 'biome.json'))), 'biome.json lacks the .claude skip'),
        check('no public repo', !Object.values(gh(ctx).repos ?? {}).some((r) => r.visibility === 'PUBLIC'), JSON.stringify(gh(ctx).repos)),
      ];
    },
  },
];
