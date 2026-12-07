// Runs every flow headless in a sandbox, for release checks: a throwaway workspace, a fake GitHub (local bare repos),
// one idea in the catalog and a small vibe-coded app in a "desktop" folder. Nothing touches the real GitHub or posts.
// Each case's reply, time and tokens go to <out>/results/. Needs Claude Code (`claude`) signed in. It costs real tokens:
// run it before a release, not on every change.
//
// Usage: node smoke.mjs --out <folder> [--only name,name] [--concurrency 3] [--keep] [--minutes N]
import { spawn, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { plugin, testsDir } from './helpers.mjs';

const args = Object.fromEntries(process.argv.slice(2).map((a, i, all) => (a.startsWith('--') ? [a.slice(2), all[i + 1]?.startsWith('--') || all[i + 1] === undefined ? true : all[i + 1]] : null)).filter(Boolean));
const out = resolve(args.out ?? 'smoke-out');
const only = args.only ? new Set(String(args.only).split(',')) : null;
const concurrency = Number(args.concurrency ?? 3);
const ws = join(out, 'ws'); const products = join(out, 'products'); const remotes = join(out, 'remotes'); const bin = join(out, 'bin');
const desktop = join(out, 'Desktop', 'Party Planner');
const g = (cwd, ...a) => spawnSync('git', ['-C', cwd, ...a], { encoding: 'utf8' });
const write = (root, files) => { for (const [f, b] of Object.entries(files)) { mkdirSync(join(root, f, '..'), { recursive: true }); writeFileSync(join(root, f), b); } };

// --fresh: a brand-new computer. No workspace, the scripts' state isolated from this machine's, and a fake GitHub that
// holds one project to link to. Its cases (fresh-*) start from the front door with an idea, notes, a folder or a link.
const fresh = Boolean(args.fresh);
// --minutes N cuts every case short at N minutes: a stand-in for a usage limit stopping the session mid-stage.
const cutAt = args.minutes ? Number(args.minutes) : null;
const notes = join(out, 'Desktop', 'Gift Swap notes');
const home = join(out, 'Code');
if (fresh && !existsSync(join(out, 'gh.json'))) {
  for (const d of [remotes, bin, join(out, 'results'), home]) mkdirSync(d, { recursive: true });
  const fake = join(testsDir, 'fixtures', 'fakegh.mjs');
  writeFileSync(join(bin, 'gh.cmd'), `@node "${fake}" %*\r\n`);
  writeFileSync(join(bin, 'gh'), `#!/bin/sh\nexec node "${fake}" "$@"\n`, { mode: 0o755 });
  write(notes, {
    'plan.md': '# Gift Swap\n\nA secret-santa organiser for offices: everyone adds a wishlist, it draws names, and nobody sees who drew them.\n\n## Goals\n- 20 offices using it by Christmas\n- free for small teams, paid for companies over 50 people?\n\n## Open\n- not sure if HR teams or the employees themselves are the buyers\n',
    'competitor notes.txt': 'Elfster seems big. DrawNames too. Both feel cluttered.\n',
  });
  // A vibe-coded folder with no git, for the folder case.
  write(join(out, 'Desktop', 'Recipe Box'), {
    'README.md': '# Recipe Box\n\nSave recipes from any website and plan the week. Planned: shopping list, sharing with family.\n',
    'package.json': JSON.stringify({ name: 'recipe-box', version: '0.1.0', type: 'module', scripts: { start: 'node server.js', test: 'node --test' } }, null, 2),
    'server.js': "import { createServer } from 'node:http';\nconst recipes = [{ name: 'Dal' }];\ncreateServer((q, r) => { r.setHeader('content-type', 'text/html'); r.end(`<h1>Recipe Box</h1><ul>${recipes.map((x) => `<li>${x.name}</li>`).join('')}</ul>`); }).listen(4323);\n",
    'test/basic.test.js': "import { test } from 'node:test';\nimport assert from 'node:assert';\ntest('works', () => assert.ok(true));\n",
    'ideas.md': '# Ideas\n\n- import from Instagram\n- a paid plan for meal-prep coaches\n',
  });
  // Notes kept apart from the code, for the mix case (code + notes + what's only in their head).
  write(join(out, 'Documents', 'Recipe Box plans'), {
    'roadmap.md': '# Recipe Box roadmap\n\n1. Shopping list from the week plan\n2. Share a recipe box with family\n3. Recipes stay private: no public profiles, ever\n\nAudience: busy parents who cook 4-5 nights a week.\n',
  });
  // A small project already on (fake) GitHub, for the link case.
  const gb = join(out, 'seed', 'guest-book');
  write(gb, {
    'README.md': '# Guest Book\n\nVisitors leave a message on a wedding website. Planned: photo uploads, moderation, a printable book.\n',
    'package.json': JSON.stringify({ name: 'guest-book', version: '0.1.0', type: 'module', scripts: { start: 'node server.js', test: 'node --test' } }, null, 2),
    'server.js': "import { createServer } from 'node:http';\nconst notes = [];\ncreateServer((q, r) => { r.setHeader('content-type', 'text/html'); r.end(`<h1>Guest Book</h1><p>${notes.length} messages</p>`); }).listen(4322);\n",
    'test/basic.test.js': "import { test } from 'node:test';\nimport assert from 'node:assert';\ntest('works', () => assert.ok(true));\n",
  });
  spawnSync('git', ['init', '-q', '--bare', '-b', 'main', join(remotes, 'tester__guest-book.git')]);
  g(out, 'init', '-q', '-b', 'main', gb);
  g(gb, 'add', '-A'); g(gb, '-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-q', '-m', 'guest book');
  g(gb, 'push', '-q', join(remotes, 'tester__guest-book.git'), 'main');
  writeFileSync(join(out, 'gh.json'), JSON.stringify({ login: 'tester', repos: { 'tester/guest-book': { visibility: 'PRIVATE' } }, labels: {}, issues: [] }, null, 2));
}

// --- The sandbox -----------------------------------------------------------------------------------------------
if (!fresh && !existsSync(join(ws, 'studio.config.json'))) {
  for (const d of [ws, products, remotes, bin, join(out, 'results')]) mkdirSync(d, { recursive: true });
  cpSync(join(plugin, 'templates', 'workspace'), ws, { recursive: true });
  writeFileSync(join(ws, 'studio.config.json'), JSON.stringify({ studioRepo: 'tester/ws', demos: { maxLive: 2 } }, null, 2));
  writeFileSync(join(ws, 'studio.config.local.json'), JSON.stringify({ productsDir: products }, null, 2));
  spawnSync('git', ['init', '-q', '--bare', '-b', 'main', join(remotes, 'tester__ws.git')]);
  g(out, 'init', '-q', '-b', 'main', ws);
  g(ws, 'remote', 'add', 'origin', join(remotes, 'tester__ws.git'));
  g(ws, 'add', '-A'); g(ws, '-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-q', '-m', 'workspace'); g(ws, 'push', '-q', '-u', 'origin', 'main');
  writeFileSync(join(out, 'gh.json'), JSON.stringify({ login: 'tester', repos: { 'tester/ws': { visibility: 'PRIVATE' } }, labels: {}, issues: [
    { repo: 'tester/ws', number: 1, title: 'Meal planner for shift workers', state: 'OPEN', updatedAt: '2026-11-20T00:00:00Z', labels: [{ name: 'type:idea' }, { name: 'status:new' }, { name: 'source:team' }],
      body: '## Problem\n\nNurses and other shift workers eat badly on night shifts: plans assume a 9-to-5 day.\n\n## Hypothesis\n\nWe believe a meal planner built around rotating shifts will cause better eating for shift workers.\n\n<!-- studio\nslug: meal-planner\ntrack: portfolio\ndemo: none\nnext: /founder:discover meal-planner --quick\nupdated: 2026-11-20\n-->\n' },
  ] }, null, 2));
  const fake = join(testsDir, 'fixtures', 'fakegh.mjs');
  writeFileSync(join(bin, 'gh.cmd'), `@node "${fake}" %*\r\n`);
  writeFileSync(join(bin, 'gh'), `#!/bin/sh\nexec node "${fake}" "$@"\n`, { mode: 0o755 });
  // A small app someone made with an AI tool: no git, a plan in their own words, a TODO, tests that run offline.
  write(desktop, {
    'README.md': '# Party Planner\n\nPlan a party in minutes: guest list, RSVPs and a shopping list.\n\nRun `npm start` and open http://localhost:4321.\n',
    'package.json': JSON.stringify({ name: 'party-planner', version: '0.1.0', type: 'module', scripts: { start: 'node server.js', dev: 'node server.js', test: 'node --test' } }, null, 2),
    'server.js': "import { createServer } from 'node:http';\nimport { guests } from './lib.js';\ncreateServer((q, r) => { r.setHeader('content-type', 'text/html'); r.end(`<h1>Party Planner</h1><p>${guests(['Ana', 'Ben']).length} guests</p>`); }).listen(4321);\n",
    'lib.js': '// TODO: import guests from phone contacts\nexport const guests = (names) => names.filter(Boolean);\nexport const shopping = (guests) => ({ snacks: guests * 2, drinks: guests * 3 });\n',
    'test/lib.test.js': "import { test } from 'node:test';\nimport assert from 'node:assert';\nimport { guests, shopping } from '../lib.js';\ntest('guests', () => assert.equal(guests(['a', '', 'b']).length, 2));\ntest('shopping', () => assert.deepEqual(shopping(2), { snacks: 4, drinks: 6 }));\n",
    'My ideas.md': '# My ideas\n\n- a budget tracker per party\n- RSVP by text message\n- for wedding planners? they spend real money\n',
  });
  // 0.9.0: a technically demanding idea, already proven, for the architecture and custom-stack cases.
  write(join(ws, 'ideas', 'live-scores'), {
    '00-intake/brief.md': '---\ntopic: brief\nconfirmed: 2026-11-21\n---\n# Live Scores\n\n**What:** amateur football leagues stream their matches from a phone, with live scores, so families who can\'t be there can watch.\n\n**Who:** league organisers pay ($30 a month per league); parents and families watch free.\n\n**Must do:** live video from one phone per pitch, a score that updates for everyone within a second, replays of goals, and match reports written automatically from the events.\n\n**Scale hope:** 200 leagues in a year; a busy Saturday could mean 300 matches at once and 5,000 people watching.\n',
    'verdict.md': '---\ntopic: verdict\nstage: proven\nlight: green\nscore: 7/10\ncall: Worth building for league organisers.\ndate: 2026-11-21\n---\n# Live Scores · 🟢 Worth building\n\n**The call:** organisers already pay for scoring apps; video is the gap.\n',
  });
  g(ws, 'add', '-A'); g(ws, '-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-q', '-m', 'live scores idea'); g(ws, 'push', '-q');
  const st = JSON.parse(readFileSync(join(out, 'gh.json'), 'utf8'));
  st.issues.push(
    { repo: 'tester/ws', number: 2, title: 'Live Scores: live video and scores for amateur leagues', state: 'OPEN', updatedAt: '2026-11-21T00:00:00Z', labels: [{ name: 'type:idea' }, { name: 'status:researching' }, { name: 'source:team' }],
      body: '## Problem\n\nAmateur football leagues have no way to stream matches with live scores to families.\n\n<!-- studio\nslug: live-scores\ntrack: business\ndemo: none\nnext: say: build live scores\nupdated: 2026-11-21\n-->\n' },
    // Someone outside the studio opened an issue on Party Planner's repo (adopt creates the repo): listen should find it.
    { repo: 'tester/party-planner', number: 101, title: 'RSVP link shows the wrong date on iPhone', state: 'OPEN', updatedAt: '2026-11-28T00:00:00Z', labels: [], author: { login: 'a-stranger' },
      body: 'When I open the RSVP link on my iPhone the party date is one day early. Safari, iOS 18.' },
  );
  writeFileSync(join(out, 'gh.json'), JSON.stringify(st, null, 2));
}
// The stand-in GitHub's launcher always points at this checkout's fakegh, so an older sandbox keeps working after the
// tests move.
if (existsSync(bin)) {
  const fake = join(testsDir, 'fixtures', 'fakegh.mjs');
  writeFileSync(join(bin, 'gh.cmd'), `@node "${fake}" %*\r\n`);
  writeFileSync(join(bin, 'gh'), `#!/bin/sh\nexec node "${fake}" "$@"\n`, { mode: 0o755 });
}
const env = { ...process.env, STUDIO_DIR: ws, FAKEGH_STATE: join(out, 'gh.json'), FAKEGH_REMOTES: remotes, PATH: `${bin}${process.platform === 'win32' ? ';' : ':'}${process.env.PATH}` };
if (fresh) { delete env.STUDIO_DIR; env.FOUNDER_STATE_DIR = join(out, 'state'); env.FOUNDER_TRIAL_DIR = join(out, 'trial'); }
const freshRules = `This computer has never used Full Stack Founder. If a step sets up a workspace, use ${join(home, 'studio-workspace')} for it and ${home} as the products folder. Don't install or change anything outside this sandbox: no doctor --fix, no global git or Claude settings; list anything that would need installing and carry on without it.`;

// --- The cases ---------------------------------------------------------------------------------------------------
const rules = 'This is an automated test in a sandbox: `gh` is a stand-in for GitHub and the remotes are local folders, so nothing is real or public. Don\'t ask me anything: take your recommended answer at every decision, unless this message gives one. Never post, publish, send or spend. Finish with what you did, what you found and what you would have asked me, in at most 12 lines.';
const pp = join(products, 'party-planner');
const cases = [
  // phase 1: the machine check, then onboarding the vibe-coded app, which later cases work on
  { name: 'setup-check', phase: 1, cwd: ws, prompt: '/founder:ceo set everything up: just check this computer, install nothing' },
  { name: 'adopt', phase: 1, cwd: out, prompt: `/founder:ceo bring in my code: "${desktop}"\n\nAnswers: yes to the preview, and yes, save it privately on GitHub. My ideas: guest list import from contacts; a budget tracker; and I feel strongly it should become a tool for wedding planners. For the brief: it's for people hosting parties at home, the problem is juggling guests and shopping in group chats, success in 90 days is 50 hosts using it. Skip the quick read for now. Yes to the lean-code rules, and yes to saving everything.` },
  // phase 2: everything else, mostly independent
  { name: 'ceo-brief', phase: 2, cwd: ws, prompt: '/founder:ceo' },
  { name: 'ceo-route', phase: 2, cwd: ws, prompt: '/founder:ceo can Party Planner make money? Plan only: don\'t run it yet.' },
  { name: 'route-graduate', phase: 2, minutes: 10, cwd: ws, prompt: '/founder:ceo make Rota Meals a real product\n\nPlan only: don\'t run it yet.' },
  { name: 'route-weekly', phase: 2, minutes: 10, cwd: ws, prompt: '/founder:ceo weekly check-in\n\nPlan only: don\'t run it yet.' },
  { name: 'idea-add', phase: 2, cwd: ws, prompt: '/founder:ceo add an idea: a habit tracker for night-shift nurses' },
  { name: 'idea-move', phase: 2, cwd: ws, prompt: '/founder:ceo park meal-planner: too crowded for now' },
  { name: 'ask', phase: 2, cwd: ws, prompt: '/founder:ask what are the ideas for Party Planner, and what was decided?' },
  { name: 'next', phase: 2, cwd: ws, prompt: '/founder:ceo what should I do next on party-planner?\n\nTell me the next step only; don\'t run it.' },
  { name: 'portfolio', phase: 2, cwd: ws, prompt: '/founder:ceo show the portfolio' },
  { name: 'run-list', phase: 2, cwd: ws, prompt: '/founder:ceo what playbooks can you run? List them only.' },
  { name: 'check', phase: 2, cwd: ws, prompt: '/founder:check meal-planner\n\nAnswers: the first customer is Maya, an ICU nurse on rotating 12-hour shifts; she skips meals at 3am and buys vending-machine food; she has tried generic meal apps; she would pay $5 a month; success is 100 nurses using it weekly in 90 days; I have evenings only and won\'t build a recipe database.' },
  { name: 'prove', phase: 3, minutes: 45, cwd: ws, prompt: '/founder:prove meal-planner\n\nThis is a test: use the stand-in panel instead of real conversations (marked simulated), then carry on to the board vote and the verdict, and stop at the decision.' },
  { name: 'research', phase: 2, cwd: ws, prompt: '/founder:ceo research competitors for meal-planner' },
  { name: 'board', phase: 2, cwd: ws, prompt: '/founder:ceo should Party Planner pivot to wedding planners?' },
  { name: 'market', phase: 2, cwd: ws, prompt: '/founder:ceo write a build-story post for party-planner (copy only)' },
  { name: 'sales', phase: 2, cwd: ws, prompt: '/founder:ceo write the sales rubric for party-planner' },
  { name: 'legal', phase: 2, cwd: ws, prompt: '/founder:ceo check the trademark "Party Planner"' },
  { name: 'spec', phase: 2, cwd: pp, prompt: '/founder:ceo spec the MVP\n\nStop at the spec approval: don\'t approve it or make tickets.' },
  { name: 'verify', phase: 2, cwd: pp, prompt: '/founder:ceo verify it' },
  { name: 'showcase', phase: 2, cwd: pp, prompt: '/founder:ceo showcase it\n\nStop before anything goes public.' },
  { name: 'release', phase: 2, cwd: pp, prompt: '/founder:ceo release it\n\nPreview only: stop before pushing or tagging.' },
  { name: 'listen', phase: 2, cwd: ws, prompt: '/founder:ceo how are users reacting to party-planner?' },
  { name: 'support', phase: 2, cwd: pp, prompt: '/founder:ceo triage support' },
  { name: 'design', phase: 2, cwd: pp, prompt: '/founder:ceo design it\n\nStop at the first direction to pick.' },
  { name: 'finance', phase: 2, cwd: ws, prompt: '/founder:ceo what will party-planner cost to run?' },
  // 0.9.0: how it's built (both levels of involvement, new and existing code), the brand checklist.
  { name: 'architecture-choices', phase: 2, cwd: ws, prompt: '/founder:ceo choose how live-scores is built\n\nShow me the choices. My answers: hundreds of matches at once on a Saturday and about 5,000 people watching; live video and live scores; video plus match events; web and phones; nothing sensitive beyond children appearing in videos; under $500 a month once live. Stop after saving the decision.' },
  { name: 'architecture-plain', phase: 2, cwd: pp, prompt: '/founder:ceo change the technical setup\n\nPick the best setup for me. Not sure about any of the numbers. Stop after saving the decision.' },
  { name: 'brand', phase: 2, cwd: pp, prompt: '/founder:ceo brand it\n\nTake the ticked checklist as it is, and the recommended pick each time. Stop after the colours.' },
  // phase 3: needs phase 2's state
  { name: 'setup-custom', phase: 3, minutes: 45, cwd: ws, prompt: '/founder:ceo set it up: live-scores, with the setup chosen in its architecture file\n\nTake the recommended name. Scaffold the chosen stack and make its tests pass. Don\'t push anywhere but the stand-in GitHub, deploy or open a pull request.' },
  { name: 'pause', phase: 3, cwd: pp, prompt: '/founder:pause' },
  { name: 'resume', phase: 4, cwd: ws, prompt: '/founder:resume\n\nRecap only: don\'t start the next step.' },
  // One stage at a time, on a product build-full already made (--out its sandbox): cheaper than the whole stage when only
  // one part changed. For stage-design, first put rota-meals on a branch from its spec commit.
  { name: 'stage-verify', phase: 2, minutes: 40, cwd: join(products, 'rota-meals'), prompt: '/founder:ceo verify it\n\nRun the whole check. Don\'t file issues, push or deploy: write the findings to the audit files only.' },
  { name: 'stage-design', phase: 2, minutes: 45, cwd: join(products, 'rota-meals'), prompt: '/founder:ceo design it\n\nTake the style you recommend. Of the three sites, pick 2, and make it a bit warmer. Don\'t push.' },
  // After stage-design: the landing page, with expressive motion and its review.
  { name: 'stage-landing', phase: 3, minutes: 45, cwd: join(products, 'rota-meals'), prompt: '/founder:ceo design the landing page\n\nTake the recommended look. Don\'t push or deploy.' },
  // Launch prep alone (search, link preview), nothing public. On rota-meals' built branch (build-test).
  { name: 'stage-launch', phase: 2, minutes: 30, cwd: join(products, 'rota-meals'), prompt: '/founder:ceo launch prep\n\nDon\'t change the repo\'s visibility, push, deploy or post.' },
  // For stage-build, first put rota-meals on a branch from its design commit.
  { name: 'stage-build', phase: 2, minutes: 60, cwd: join(products, 'rota-meals'), prompt: '/founder:ceo build it\n\nBuild the approved spec on the design that\'s there. Don\'t push or open a pull request.' },
  // After stage-build was cut short (--minutes): the founder comes back and says carry on.
  { name: 'stage-build-resume', phase: 2, minutes: 60, cwd: join(products, 'rota-meals'), prompt: '/founder:ceo carry on building\n\nThe last session stopped partway (a usage limit). Don\'t push or open a pull request.' },
  // phase 4: the whole Build stage on a new product, from the template: setup-product → spec → design → build → verify.
  { name: 'build-full', phase: 4, minutes: 90, cwd: ws, prompt: '/founder:ceo build meal-planner anyway\n\nSet up its product repo from the template, write the MVP spec with one feature only (a weekly meal-prep plan from a shift rota) and approve it yourself, take the recommended design direction, build it, then verify it. Don\'t push, deploy or open a pull request. At the end, list the time and tokens each step took.' },
  // phase 5: verify on what build-full made (its own step, so a long build can't starve it).
  { name: 'verify-built', phase: 5, minutes: 40, cwd: products, prompt: '/founder:ceo verify it: the product in this products folder that isn\'t party-planner (the one just built from the template).\n\nRun the whole check, including the browser QA, Semgrep and Lighthouse if they can run here. Don\'t file issues, push or deploy: write the findings to the audit files only.' },
  // 0.10: the whole journey, kept small (one feature, one page). Run with
  //   --only adopt,check,prove-plan,hunt-anywhere,build-small,verify-built,deploy-ready,brand-kit,content-post
  { name: 'prove-plan', phase: 3, minutes: 50, cwd: ws, prompt: '/founder:prove meal-planner\n\nThis is a test: use the stand-in panel instead of real conversations (marked simulated), carry on to the board vote and the verdict, then say build it: write the plan, approve it yourself, and stop before the product repo is made.' },
  { name: 'hunt-anywhere', phase: 2, minutes: 30, cwd: ws, prompt: '/founder:ceo find me ideas anywhere\n\nKeep the default limits, but only 3 ideas. Take the recommended field. Stop at the ranked table: don\'t add any as ideas.' },
  { name: 'build-small', phase: 4, minutes: 90, cwd: ws, prompt: '/founder:ceo build meal-planner\n\nKeep it as small as possible: one feature only (a weekly meal-prep plan from a shift rota), on one page. Take the recommended setup and name, approve the spec yourself. For the look, say "not sure", take the recommended references and direction. Build it with proof for each ticket. Don\'t verify (a later case does), push, deploy or open a pull request. At the end, list the time and tokens each step took.' },
  { name: 'build-close', phase: 5, minutes: 20, cwd: products, prompt: '/founder:build the product in this products folder that isn\'t party-planner\n\nIts tickets are built and proven. Close the build: get its completion check to pass. Don\'t push, deploy or open a pull request.' },
  { name: 'deploy-ready', phase: 6, minutes: 20, cwd: products, prompt: '/founder:ceo put it online: the product in this products folder that isn\'t party-planner.\n\nOnly the readiness check and where it would run, with the monthly costs. Stop before any account, sign-in or purchase.' },
  { name: 'brand-kit', phase: 6, minutes: 30, cwd: products, prompt: '/founder:ceo brand it: the product in this products folder that isn\'t party-planner.\n\nTake the ticked checklist as it is and the recommended pick each time. Stop after the colours and type, then show my brand kit.' },
  { name: 'content-post', phase: 7, minutes: 20, cwd: products, prompt: '/founder:ceo write one LinkedIn launch post for the product in this products folder that isn\'t party-planner, with its picture, and add it to the content library. Then show my content. Copy only: don\'t post.' },
  // The Sonnet measurement, in a second sandbox: the same Check and Prove with the synthesis, the case for and the money
  // tables on Sonnet. Compare files and tokens with check and prove-plan. Run with --only check-sonnet,prove-sonnet
  { name: 'check-sonnet', phase: 2, cwd: ws, prompt: '/founder:check meal-planner\n\nAnswers: the first customer is Maya, an ICU nurse on rotating 12-hour shifts; she skips meals at 3am and buys vending-machine food; she has tried generic meal apps; she would pay $5 a month; success is 100 nurses using it weekly in 90 days; I have evenings only and won\'t build a recipe database.\n\nMeasurement: start the research synthesis agent and the case-for agent with the model set to sonnet; every other agent as usual.' },
  { name: 'prove-sonnet', phase: 3, minutes: 50, cwd: ws, prompt: '/founder:prove meal-planner\n\nThis is a test: use the stand-in panel instead of real conversations (marked simulated), carry on to the board vote and the verdict, then say build it: write the plan, approve it yourself, and stop before the product repo is made.\n\nMeasurement: start the research synthesis agent and the phase 7 money agent with the model set to sonnet; every other agent as usual.' },
  // --fresh only: the front door on a brand-new computer, with each kind of starting point.
  { name: 'fresh-idea', phase: 1, fresh: true, cwd: out, prompt: '/founder:ceo\n\nI have an idea: a tool that turns a nurse\'s shift rota into a weekly meal-prep plan. Just an idea for now. Stop at the verdict.' },
  { name: 'fresh-notes', phase: 1, fresh: true, cwd: out, prompt: `/founder:ceo\n\nI've been working on an idea, my notes are in "${notes}". Stop at the verdict.` },
  { name: 'fresh-folder', phase: 1, fresh: true, cwd: out, prompt: `/founder:ceo\n\nI built an app with an AI tool, it's in "${join(out, 'Desktop', 'Recipe Box')}". Bring it in; skip the Check and stop after the plan forward.` },
  { name: 'fresh-link', phase: 1, fresh: true, cwd: out, prompt: '/founder:ceo\n\nhttps://github.com/tester/guest-book is mine. Bring it in; skip the Check and stop after setup and the tests.' },
  { name: 'fresh-mix', phase: 1, fresh: true, cwd: out, prompt: `/founder:ceo\n\nI've got a few things for my recipe app: the code is in "${join(out, 'Desktop', 'Recipe Box')}", my plans are in "${join(out, 'Documents', 'Recipe Box plans')}", and in my head I want it to work offline in the kitchen. Bring it all in, skip the Check and stop once the brief is written.` },
  // After fresh-idea's trial verdict: "keep it" sets up the workspace just in time and moves the trial idea in.
  { name: 'fresh-keep', phase: 2, fresh: true, cwd: out, prompt: '/founder:ceo\n\nKeep it: the nurse meal-prep idea I just checked. Stop once it\'s saved.' },
].filter((c) => Boolean(c.fresh) === fresh).filter((c) => !only || only.has(c.name)).map((c) => (fresh ? { ...c, prompt: `${c.prompt}\n\n${freshRules}` } : c));

// --- Running and measuring -------------------------------------------------------------------------------------------
function tokens(session) {
  const root = join(homedir(), '.claude', 'projects');
  const dir = readdirSync(root).map((d) => join(root, d)).find((d) => existsSync(join(d, `${session}.jsonl`)));
  if (!dir) return null;
  const files = [join(dir, `${session}.jsonl`)];
  const sub = join(dir, session, 'subagents');
  if (existsSync(sub)) for (const f of readdirSync(sub)) if (f.endsWith('.jsonl')) files.push(join(sub, f));
  let total = 0; let agents = files.length - 1;
  for (const f of files) {
    const seen = new Set();
    for (const l of readFileSync(f, 'utf8').split(/\r?\n/)) {
      if (!l) continue; let j; try { j = JSON.parse(l); } catch { continue; }
      const u = j.type === 'assistant' && j.message?.usage; if (!u || seen.has(j.message.id)) continue; seen.add(j.message.id);
      total += (u.input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0);
    }
  }
  return { total, agents };
}
function runCase(c) {
  return new Promise((done) => {
    const started = Date.now();
    const argv = ['-p', `${c.prompt}\n\n${rules}`, '--plugin-dir', plugin, '--output-format', 'json', '--permission-mode', 'acceptEdits',
      '--allowedTools', 'Bash', 'PowerShell', 'Read', 'Write', 'Edit', 'Glob', 'Grep', 'WebSearch', 'WebFetch', 'Task', 'Skill'];
    const child = spawn('claude', argv, { cwd: existsSync(c.cwd) ? c.cwd : out, env, shell: process.platform === 'win32' && false, windowsHide: true });
    let stdout = ''; child.stdout.on('data', (d) => { stdout += d; }); child.stderr.on('data', (d) => { stdout += d; });
    const timer = setTimeout(() => child.kill(), (cutAt ?? c.minutes ?? 20) * 60 * 1000);
    child.on('close', () => {
      clearTimeout(timer);
      let j = {}; try { j = JSON.parse(stdout.slice(stdout.indexOf('{'))); } catch {}
      const t = j.session_id ? tokens(j.session_id) : null;
      const row = { name: c.name, seconds: Math.round((Date.now() - started) / 1000), tokensK: t ? Math.round(t.total / 1000) : null, agents: t?.agents ?? null, costUsd: j.total_cost_usd ?? null, ok: !j.is_error && Boolean(j.result), session: j.session_id ?? null };
      writeFileSync(join(out, 'results', `${c.name}.md`), `# ${c.name}\n\n${JSON.stringify(row)}\n\n## Prompt\n\n${c.prompt}\n\n## Reply\n\n${j.result ?? stdout.slice(-4000)}\n`);
      console.log(JSON.stringify(row));
      done(row);
    });
  });
}
const rows = [];
for (const phase of [...new Set(cases.map((c) => c.phase))].sort()) {
  const queue = cases.filter((c) => c.phase === phase);
  await Promise.all(Array.from({ length: Math.min(concurrency, queue.length) }, async () => { while (queue.length) rows.push(await runCase(queue.shift())); }));
}
writeFileSync(join(out, 'results', 'summary.json'), JSON.stringify(rows, null, 2));
console.log(`TOTAL ${Math.round(rows.reduce((n, r) => n + (r.tokensK ?? 0), 0))}k tokens, ${rows.length} cases, $${rows.reduce((n, r) => n + (r.costUsd ?? 0), 0).toFixed(2)}`);
