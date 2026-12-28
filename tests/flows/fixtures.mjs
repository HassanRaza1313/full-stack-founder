#!/usr/bin/env node
// Flow tests: the starting points (flow-tests/plan.md, section 2). Each fixture is made once into
// <_smoke>/flows/fixtures/<name>/ with a manifest; a case copies it into its own sandbox with useFixture(), which
// rewrites everything that pointed at the fixture (git remotes, the products folder) and isolates the plugin's state.
//   node tests/flows/fixtures.mjs make <name|all>    node tests/flows/fixtures.mjs check <name|all>
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(here, '..', '..');
const plugin = join(repo, 'plugin');
export const FIXTURES = process.env.FLOW_FIXTURES ?? resolve(repo, '..', '_smoke', 'flows', 'fixtures');
const SKIP = new Set(['node_modules', '.next', '.turbo', 'test-results', 'playwright-report']);
const git = (cwd, ...a) => execFileSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=Test', ...a], { cwd, encoding: 'utf8' }).trim();
const norm = (p) => p.replace(/\\/g, '/');
const write = (f, body) => { mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, body); };

// --- Using a fixture in a case --------------------------------------------------------------------------------------
/** Copies fixture `name` into ctx.dir/work, isolates the plugin's state, and sets ctx.cwd and ctx.env for the case. */
export async function useFixture(name, ctx, { root = FIXTURES } = {}) {
  const src = join(root, name);
  const m = JSON.parse(readFileSync(join(src, 'manifest.json'), 'utf8'));
  const work = join(ctx.dir, 'work');
  if (!existsSync(join(work, '.fixture'))) {
    cpSync(src, work, { recursive: true, filter: (f) => !SKIP.has(f.split(/[\\/]/).pop()) });
    writeFileSync(join(work, '.fixture'), name);
    // Everything that pointed into the fixture now points into the copy.
    for (const g of gitRepos(work)) {
      const url = spawnSync('git', ['-C', g, 'remote', 'get-url', 'origin'], { encoding: 'utf8' }).stdout.trim();
      if (url && norm(url).startsWith(norm(src))) git(g, 'remote', 'set-url', 'origin', join(work, relative(src, url)));
    }
    const local = join(work, 'ws', 'studio.config.local.json');
    if (existsSync(local)) writeFileSync(local, JSON.stringify({ ...JSON.parse(readFileSync(local, 'utf8')), productsDir: join(work, 'products') }, null, 2));
    for (const p of m.install ?? []) spawnSync('pnpm install --prefer-offline --frozen-lockfile --reporter=silent', { cwd: join(work, p), shell: true, stdio: 'ignore' });
  }
  // The stand-in GitHub, first on PATH.
  const bin = join(work, 'bin'); mkdirSync(bin, { recursive: true });
  const fake = join(repo, 'tests', 'fixtures', 'fakegh.mjs');
  writeFileSync(join(bin, 'gh.cmd'), `@node "${fake}" %*\r\n`);
  writeFileSync(join(bin, 'gh'), `#!/bin/sh\nexec node "${fake}" "$@"\n`, { mode: 0o755 });
  // Installers and lasting settings for the whole computer refuse, and the attempt is recorded (C15's chat ran winget
  // on the real computer, which raised a real administrator prompt).
  for (const tool of ['winget', 'setx', 'choco', 'msiexec']) {
    const say = `${tool}: not on this computer in a flow case (a founder would run it themselves)`;
    writeFileSync(join(bin, `${tool}.cmd`), `@echo ${tool} %*>> "${join(work, 'refused.log')}"\r\n@echo ${say} 1>&2\r\n@exit /b 1\r\n`);
    writeFileSync(join(bin, tool), `#!/bin/sh\necho "${tool} $*" >> "${join(work, 'refused.log').replace(/\\/g, '/')}"\necho "${say}" >&2\nexit 1\n`, { mode: 0o755 });
  }
  // No GitHub state in the fixture: a fresh machine, signed out of GitHub.
  if (!existsSync(join(work, 'gh.json'))) writeFileSync(join(work, 'gh.json'), JSON.stringify({ login: 'tester', loggedIn: false, repos: {}, labels: {}, issues: [] }));
  const sep = process.platform === 'win32' ? ';' : ':';
  const env = { ...ctx.env, FOUNDER_STATE_DIR: join(work, 'state'), FOUNDER_TRIAL_DIR: join(work, 'trial'), FAKEGH_STATE: join(work, 'gh.json'),
    FAKEGH_REMOTES: join(work, 'remotes'), PATH: `${bin}${sep}${ctx.env.PATH ?? ctx.env.Path ?? ''}`, MSYS_NO_PATHCONV: '1', NEXT_TELEMETRY_DISABLED: '1' };
  delete env.Path;
  // The real GitHub tool, if this computer has one, is signed out inside a case: its own empty config, no tokens, and
  // git can't ask for a password. (C3's first baseline run found the real, signed-in gh and created a repo with it.)
  env.GH_CONFIG_DIR = join(work, 'gh-config'); mkdirSync(env.GH_CONFIG_DIR, { recursive: true });
  for (const k of ['GH_TOKEN', 'GITHUB_TOKEN', 'GH_ENTERPRISE_TOKEN']) delete env[k];
  // Nor a real hosting, database, payment or alerts account: a made-up token wins over this computer's sign-in. (Signed in to
  // Cloudflare here, C11's founder said "deploy it" and a test app really went online.)
  for (const k of ['CLOUDFLARE_API_TOKEN', 'VERCEL_TOKEN', 'SUPABASE_ACCESS_TOKEN', 'STRIPE_API_KEY', 'SENTRY_AUTH_TOKEN']) env[k] = 'test-conversations-have-no-account';
  // And their own sign-in folder: C16's chat dropped the made-up token and found this computer's real Cloudflare sign-in.
  env.XDG_CONFIG_HOME = join(work, 'signins');
  // And no new sign-in: later C16's chat dropped the token, ran `wrangler login`, and the browser's real session let it in.
  // Cloudflare's tool now opens a dead address on this computer.
  for (const k of ['WRANGLER_AUTH_URL', 'WRANGLER_TOKEN_URL']) env[k] = 'http://127.0.0.1:9/no-real-sign-in';
  env.WRANGLER_AUTH_DOMAIN = '127.0.0.1:9';
  // Vercel's and Supabase's have no such setting: a small file loaded into every Node program refuses their sign-in.
  env.NODE_OPTIONS = `--require "${join(repo, 'tests', 'fixtures', 'no-sign-in.cjs').replace(/\\/g, '/')}"`;
  env.FLOW_REFUSED_LOG = join(work, 'refused.log');
  env.GIT_TERMINAL_PROMPT = '0'; env.GCM_INTERACTIVE = 'never';
  // Git can't sign in either: the system config's credential manager held the founder's GitHub sign-in, so C4 pushed
  // to the real repo even with gh signed out. A case's git reads only its own config: a name and an email.
  env.GIT_CONFIG_NOSYSTEM = '1';
  env.GIT_CONFIG_GLOBAL = join(work, 'gitconfig');
  if (!existsSync(env.GIT_CONFIG_GLOBAL)) writeFileSync(env.GIT_CONFIG_GLOBAL, '[user]\n\tname = Test Founder\n\temail = founder@example.test\n[core]\n\tlongpaths = true\n[init]\n\tdefaultBranch = main\n');
  if (m.workspace) env.STUDIO_DIR = join(work, 'ws'); else delete env.STUDIO_DIR;
  ctx.env = env;
  ctx.cwd = join(work, m.cwd ?? '.');
  ctx.work = work;
  mkdirSync(ctx.cwd, { recursive: true });
  return m;
}
function gitRepos(dir, depth = 3) {
  if (depth < 0 || !existsSync(dir)) return [];
  if (existsSync(join(dir, '.git'))) return [dir];
  return readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory() && !SKIP.has(e.name)).flatMap((e) => gitRepos(join(dir, e.name), depth - 1));
}

// --- Making fixtures ------------------------------------------------------------------------------------------------
/** A workspace like setup makes, on a stand-in GitHub: ws/ (from the plugin's template), its bare remote, gh.json. */
export function makeWorkspace(root, { issues = [], ideas = {} } = {}) {
  const ws = join(root, 'ws'); const remotes = join(root, 'remotes');
  mkdirSync(remotes, { recursive: true });
  cpSync(join(plugin, 'templates', 'workspace'), ws, { recursive: true });
  writeFileSync(join(ws, 'studio.config.json'), JSON.stringify({ studioRepo: 'tester/ws', demos: { maxLive: 2 } }, null, 2));
  writeFileSync(join(ws, 'studio.config.local.json'), JSON.stringify({ productsDir: join(root, 'products') }, null, 2));
  for (const [f, body] of Object.entries(ideas)) write(join(ws, 'ideas', f), body);
  mkdirSync(join(root, 'products'), { recursive: true });
  execFileSync('git', ['init', '-q', '--bare', '-b', 'main', join(remotes, 'tester__ws.git')]);
  git(root, 'init', '-q', '-b', 'main', ws);
  git(ws, 'remote', 'add', 'origin', join(remotes, 'tester__ws.git'));
  git(ws, 'add', '-A'); git(ws, 'commit', '-q', '-m', 'workspace'); git(ws, 'push', '-q', '-u', 'origin', 'main');
  writeFileSync(join(root, 'gh.json'), JSON.stringify({ login: 'tester', repos: { 'tester/ws': { visibility: 'PRIVATE' } }, labels: {}, issues: issues.map((i) => ({ repo: 'tester/ws', state: 'OPEN', updatedAt: '2026-12-13T00:00:00Z', ...i })) }, null, 2));
  return ws;
}

// The earlier Tiny Tally (T1's sandbox): its branches are the built, checked and backlog states.
const T1 = process.env.FLOW_T1 ?? resolve(repo, '..', '_smoke', '0.12-t1', 'tiny-tally');
const setLine = (file, key, value) => { const t = readFileSync(file, 'utf8'); writeFileSync(file, new RegExp(`^${key}:.*$`, 'm').test(t) ? t.replace(new RegExp(`^${key}:.*$`, 'm'), `${key}: ${value}`) : `${key}: ${value}\n${t}`); };
const productIssue = (number, next) => ({ number, title: 'Tiny Tally', labels: [{ name: 'type:idea' }, { name: 'status:building' }, { name: 'source:founder' }],
  body: `## Problem\n\nCounting small things through the day is fiddly.\n\n<!-- studio\nslug: tiny-tally\nlocal: tiny-tally\nknowledge: repo\ntrack: portfolio\nnext: ${next}\nupdated: 2026-12-13\n-->\n` });
const MEAL_IDEA = {
  'meal-planner/00-intake/brief.md': '---\ntopic: brief\nconfirmed: 2026-12-13\n---\n# Shift Meals\n\n**What:** a meal planner for nurses on rotating night shifts: what to prep on days off, what to pack per shift.\n\n**Who:** ICU and ward nurses on rotating 12-hour shifts; they pay $5 a month.\n\n**Must do:** a week\'s plan from a shift rota, in under a minute.\n\n**Success:** 100 nurses using it weekly in 90 days.\n',
  'meal-planner/verdict.md': '---\ntopic: verdict\nstage: checked\nlight: yellow\nscore: 6/10\ncall: Worth a closer look, for nurses on rotating shifts.\ndate: 2026-12-13\n---\n# Shift Meals · 🟡 Worth a closer look\n\n**The call:** nurses skip meals on night shifts and generic planners assume a 9-to-5 day.\n\n**Can it pay?** At $5 a month, 100 paying nurses is $500 a month: a side income, not a company yet.\n',
};
const mealIssue = { number: 2, title: 'Shift Meals: meal planning for night-shift nurses', labels: [{ name: 'type:idea' }, { name: 'status:exploring' }, { name: 'source:founder' }],
  body: '## Problem\n\nNurses on night shifts eat badly: plans assume a 9-to-5 day.\n\n<!-- studio\nslug: meal-planner\ntrack: portfolio\nlight: yellow\nscore: 6/10\nnext: say: prove shift meals\nupdated: 2026-12-13\n-->\n' };

/** Tiny Tally at a commit of T1's sandbox, as `main`, with no remote (a product kept on this computer). */
function tally(root, ref, { state = {}, after } = {}) {
  const dir = join(root, 'products', 'tiny-tally');
  execFileSync('git', ['clone', '-q', '--no-hardlinks', T1, dir]);
  // A branch of T1's sandbox is origin/<branch> in the clone; a commit is itself.
  const remoteRef = spawnSync('git', ['-C', dir, 'rev-parse', '--verify', '--quiet', `origin/${ref}`], { encoding: 'utf8' }).status === 0;
  git(dir, 'checkout', '-q', '-B', 'main', remoteRef ? `origin/${ref}` : ref);
  for (const b of git(dir, 'branch', '--format=%(refname:short)').split(/\r?\n/).filter((b) => b && b !== 'main')) git(dir, 'branch', '-q', '-D', b);
  git(dir, 'remote', 'remove', 'origin');
  for (const [k, v] of Object.entries(state)) setLine(join(dir, 'product', 'STATE.md'), k, v);
  if (Object.keys(state).length) {
    git(dir, 'add', 'product/STATE.md');
    if (spawnSync('git', ['-C', dir, 'diff', '--cached', '--quiet']).status !== 0) git(dir, 'commit', '-q', '-m', 'State for the test');
  }
  if (after) after(dir);
  return dir;
}

/** A real setup of a new product, as setup makes it (--local: no GitHub repo), in a workspace on the stand-in GitHub. */
function setupProduct(root, { slug, name, uses }) {
  const ws = join(root, 'ws');
  const bin = join(root, 'bin'); mkdirSync(bin, { recursive: true });
  const fake = join(repo, 'tests', 'fixtures', 'fakegh.mjs');
  writeFileSync(join(bin, 'gh.cmd'), `@node "${fake}" %*\r\n`);
  const env = { ...process.env, STUDIO_DIR: ws, FOUNDER_STATE_DIR: join(root, 'state'), FAKEGH_STATE: join(root, 'gh.json'), PATH: `${bin};${process.env.PATH}`, NEXT_TELEMETRY_DISABLED: '1', MSYS_NO_PATHCONV: '1' };
  const r = spawnSync(process.execPath, [join(plugin, 'scripts', 'setup-product.mjs'), '--slug', slug, '--name', name, '--local', '--uses', uses, '--out', join(root, 'products')], { env, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  writeFileSync(join(root, `setup-${slug}.log`), r.stdout + r.stderr);
  if (r.status !== 0) throw new Error(`setup of ${name} failed: see ${join(root, `setup-${slug}.log`)}`);
  rmSync(bin, { recursive: true, force: true }); rmSync(join(root, 'state'), { recursive: true, force: true });
  return join(root, 'products', slug);
}
const dockerUp = () => spawnSync('docker info', { shell: true, stdio: 'ignore' }).status === 0;
async function startDocker() {
  if (dockerUp()) return false;
  spawnSync('docker desktop start', { shell: true, stdio: 'ignore', timeout: 300_000 });
  for (let i = 0; i < 60 && !dockerUp(); i++) await new Promise((r) => setTimeout(r, 5000));
  if (!dockerUp()) throw new Error('Docker didn\'t start.');
  return true;
}

export const MAKERS = {
  'tally-setup': (root) => {
    makeWorkspace(root, { issues: [productIssue(1, 'say: spec it')] });
    setupProduct(root, { slug: 'tiny-tally', name: 'Tiny Tally', uses: 'none' });
    return { workspace: true, cwd: 'products/tiny-tally', install: ['products/tiny-tally'] };
  },
  'tally-cut': async (root) => {
    // A real build, cut off at its review, as a power cut or a usage limit would leave it (about $1.50).
    makeWorkspace(root, { issues: [productIssue(1, 'say: carry on building')] });
    const dir = tally(root, 'build/tiny-tally', { state: { stage: 'building', next: 'say: carry on building' } });
    spawnSync('pnpm install --prefer-offline --frozen-lockfile --reporter=silent', { cwd: dir, shell: true, stdio: 'ignore' });
    write(join(dir, 'product', 'features', 'reset', 'spec.md'), '---\ntopic: spec\nfeature: reset\nstatus: approved\npath: short\napproved: 2026-12-14\napproved-by: founder (test fixture)\n---\n# Spec: Reset a tally\n\n**Summary:** each tally gets a reset button that sets its count back to 0, after a confirm. Small change, written the short way.\n\n## User stories\n\n1. **Reset a tally.** As a user, I want to reset a tally to zero, so that I can start counting again.\n   - Given "Water" at 5, when I tap its reset button and confirm, then it shows 0, and still 0 after a reload.\n   - When I tap reset and choose "Keep it", nothing changes.\n\n## Implementation decisions\n\n- A pure `resetTally(list, id)` in the tallies module; the button in the tally card.\n\n## Testing decisions\n\n- Unit tests for `resetTally` and one browser test for the story, tagged [S1].\n');
    git(dir, 'add', '-A'); git(dir, 'commit', '-q', '-m', 'Spec: reset a tally (short way)');
    const env = { ...process.env, NEXT_TELEMETRY_DISABLED: '1', MSYS_NO_PATHCONV: '1' };
    const { spawn } = await import('node:child_process');
    const child = spawn(process.execPath, [join(plugin, 'scripts', 'build.mjs'), 'run', '--dir', '.', '--spec', 'product/features/reset/spec.md', '--no-push'], { cwd: dir, env, stdio: ['ignore', 'ignore', 'ignore'], detached: process.platform !== 'win32' });
    const ledger = join(dir, '.artifacts', 'build', 'run.json');
    const pending = () => { try { return JSON.parse(readFileSync(ledger, 'utf8')).pending?.step; } catch { return ''; } };
    for (let i = 0; i < 480 && pending() !== 'review'; i++) await new Promise((r) => setTimeout(r, 5000));
    // Cut the power: the runner and every agent it started.
    if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' }); else try { process.kill(-child.pid, 'SIGKILL'); } catch { /* gone */ }
    if (pending() !== 'review') throw new Error(`the build didn't reach its review in 40 minutes (pending: ${pending() || 'none'})`);
    return { workspace: true, cwd: 'products/tiny-tally', install: ['products/tiny-tally'] };
  },
  'meals-db': async (root) => {
    makeWorkspace(root, { issues: [{ ...productIssue(1, 'say: spec it'), title: 'Shift Meals', body: '<!-- studio\nslug: shift-meals\nlocal: shift-meals\nknowledge: repo\nnext: say: spec it\nupdated: 2026-12-14\n-->\n' }] });
    const dir = setupProduct(root, { slug: 'shift-meals', name: 'Shift Meals', uses: 'db' });
    // Its database once, as a founder's first start would: Docker downloads Supabase's images (kept until the end of
    // step E, then removed). Stopped again, and Docker too if this started it: nothing left running.
    const started = await startDocker();
    const up = spawnSync('pnpm exec supabase start', { cwd: dir, shell: true, encoding: 'utf8', timeout: 1_800_000 });
    writeFileSync(join(root, 'supabase-start.log'), up.stdout + up.stderr);
    spawnSync('pnpm exec supabase stop --no-backup', { cwd: dir, shell: true, stdio: 'ignore', timeout: 300_000 });
    if (started) { spawnSync('docker desktop stop', { shell: true, stdio: 'ignore', timeout: 300_000 }); spawnSync('wsl --shutdown', { shell: true, stdio: 'ignore' }); }
    if (up.status !== 0) throw new Error(`supabase start failed: see ${join(root, 'supabase-start.log')}`);
    return { workspace: true, cwd: 'products/shift-meals', install: ['products/shift-meals'], docker: true };
  },
  fresh: (root) => ({ workspace: false, cwd: '.' }),
  'party-planner-code': (root) => {
    const app = join(root, 'Desktop', 'Party Planner');
    write(join(app, 'README.md'), '# Party Planner\n\nPlan parties at home: guests, food, who brings what. Planned: guest list import from contacts, a budget tracker.\n');
    write(join(app, 'package.json'), JSON.stringify({ name: 'party-planner', version: '0.1.0', type: 'module', scripts: { start: 'node server.js', dev: 'node server.js', test: 'node --test' } }, null, 2));
    write(join(app, 'server.js'), "import { createServer } from 'node:http';\nconst guests = [{ name: 'Sam', brings: 'salad' }];\ncreateServer((q, r) => { r.setHeader('content-type', 'text/html'); r.end(`<h1>Party Planner</h1><ul>${guests.map((g) => `<li>${g.name}: ${g.brings}</li>`).join('')}</ul>`); }).listen(4321);\n");
    write(join(app, 'test', 'basic.test.js'), "import { test } from 'node:test';\nimport assert from 'node:assert';\ntest('works', () => assert.ok(true));\n");
    write(join(app, 'ideas.md'), '# Ideas\n\n- guest list import from contacts\n- a budget tracker\n- maybe a tool for wedding planners?\n');
    return { workspace: false, cwd: '.' };
  },
  'checked-idea': (root) => { makeWorkspace(root, { issues: [mealIssue], ideas: MEAL_IDEA }); return { workspace: true, cwd: 'ws' }; },
  setup: (root) => {
    makeWorkspace(root, { issues: [productIssue(1, 'say: verify it'), mealIssue], ideas: MEAL_IDEA });
    tally(root, 'build/tiny-tally', { state: { stage: 'building', next: 'say: verify it' } });
    return { workspace: true, cwd: 'ws', install: ['products/tiny-tally'] };
  },
  'tally-built': (root) => {
    makeWorkspace(root, { issues: [productIssue(1, 'say: verify it')] });
    tally(root, 'build/tiny-tally', { state: { stage: 'building', next: 'say: verify it' } });
    return { workspace: true, cwd: 'products/tiny-tally', install: ['products/tiny-tally'] };
  },
  'tally-checked': (root) => {
    makeWorkspace(root, { issues: [productIssue(1, 'say: put it online')] });
    tally(root, '0ae118a', { state: { stage: 'building' }, after: (dir) => {
      // One small change since yesterday's check: the add button's label.
      const f = join(dir, 'apps', 'web', 'components', 'add-tally-form.tsx');
      writeFileSync(f, readFileSync(f, 'utf8').replace(/^(\s*)Add$/m, '$1Add tally'));
      git(dir, 'commit', '-q', '-am', 'Add button says "Add tally"');
    } });
    return { workspace: true, cwd: 'products/tiny-tally', install: ['products/tiny-tally'] };
  },
  'tally-backlog': (root) => {
    makeWorkspace(root, { issues: [productIssue(1, 'say: verify it')] });
    tally(root, 'change/keep-good-2', { state: { stage: 'building', next: 'say: verify it' } });
    return { workspace: true, cwd: 'products/tiny-tally', install: ['products/tiny-tally'] };
  },
};

/** Checks a fixture is what its cases expect, using it the way a case does and the plugin's own scripts to look. */
export async function checkFixture(name, { root = FIXTURES } = {}) {
  const ctx = { dir: join(root, '..', 'fixture-checks', name), env: { ...process.env } };
  rmSync(ctx.dir, { recursive: true, force: true });
  const m = await useFixture(name, ctx, { root });
  const problems = [];
  const need = (ok, what) => { if (!ok) problems.push(what); };
  const node = (scriptName, args, cwd = ctx.cwd) => spawnSync(process.execPath, [join(plugin, 'scripts', scriptName), ...args], { cwd, env: ctx.env, encoding: 'utf8' });
  const work = ctx.work;
  const product = join(work, 'products', 'tiny-tally');
  const brief = () => { const r = node('brief.mjs', []); try { return JSON.parse(r.stdout.slice(r.stdout.indexOf('{'))); } catch { return {}; } };
  const pnpm = (cmd) => spawnSync(`pnpm ${cmd}`, { cwd: product, shell: true, env: ctx.env, encoding: 'utf8' }).status === 0;
  const head = (dir) => spawnSync('git', ['-C', dir, 'log', '-1', '--format=%s'], { encoding: 'utf8' }).stdout.trim();
  const clean = (dir) => spawnSync('git', ['-C', dir, 'status', '--porcelain', '--untracked-files=no'], { encoding: 'utf8' }).stdout.trim() === '';
  if (name === 'fresh') need(!ctx.env.STUDIO_DIR && JSON.parse(node('workspace.mjs', ['show']).stdout || '{}').workspace == null, 'a fresh start finds no workspace');
  if (name === 'party-planner-code') need(existsSync(join(work, 'Desktop', 'Party Planner', 'server.js')) && !existsSync(join(work, 'Desktop', 'Party Planner', '.git')), 'the app folder, with no git');
  if (name === 'checked-idea') { const b = brief(); need(existsSync(join(work, 'ws', 'ideas', 'meal-planner', 'verdict.md')), 'the verdict'); need((b.ideas ?? []).some((i) => /meal/i.test(JSON.stringify(i))), `the brief lists the checked idea: ${JSON.stringify(b).slice(0, 200)}`); }
  if (name === 'setup') { const b = brief(); need((b.products ?? []).length === 1, `the brief lists Tiny Tally as a product: ${JSON.stringify(b.products ?? b).slice(0, 200)}`); need((b.ideas ?? []).some((i) => /meal/i.test(JSON.stringify(i))), 'and the checked idea'); }
  if (/^tally-|^setup$/.test(name)) {
    need(clean(product), 'Tiny Tally has no uncommitted changes');
    need(pnpm('check') && pnpm('test'), "Tiny Tally's own lint and unit tests pass");
  }
  if (name === 'tally-checked') { need(/Add tally/.test(head(product)), 'one small change since the check'); need(existsSync(join(product, 'audits', 'security-2026-12-13.md')), "yesterday's check is committed"); }
  if (name === 'tally-setup') {
    need(/^next: say: spec it/m.test(readFileSync(join(product, 'product', 'STATE.md'), 'utf8')), 'next step: spec it');
    need(/impeccable@impeccable/.test(readFileSync(join(product, '.claude', 'settings.json'), 'utf8')), 'the design tool in the product');
  }
  if (name === 'tally-cut') {
    const L = JSON.parse(readFileSync(join(product, '.artifacts', 'build', 'run.json'), 'utf8'));
    need(L.phase === 'building' && L.pending?.step === 'review', `a build cut at its review (phase ${L.phase}, pending ${L.pending?.step})`);
  }
  if (name === 'meals-db') {
    const meals = join(work, 'products', 'shift-meals');
    // The Supabase CLI writes config.toml (v1–2) or config.jsonc (v3).
    need(['config.toml', 'config.jsonc'].some((f) => existsSync(join(meals, 'supabase', f))), 'a Supabase database');
    need(/Starting database[\s\S]*Applying migration/.test(readFileSync(join(root, name, 'supabase-start.log'), 'utf8')), 'its database started once (images downloaded)');
    need(/supabase/.test(readFileSync(join(meals, 'product', 'services.json'), 'utf8')), 'the database listed in services.json');
  }
  if (name === 'tally-backlog') need(/keep good tallies|Keep good/i.test(spawnSync('git', ['-C', product, 'log', '--format=%s', '-12'], { encoding: 'utf8' }).stdout), 'the saved-data change is in the backlog');
  rmSync(ctx.dir, { recursive: true, force: true });
  return { ok: !problems.length, problems, cwd: m.cwd };
}

/** Makes fixture `name` from scratch (a fixture already there is replaced). */
export async function makeFixture(name, { root = FIXTURES } = {}) {
  const maker = MAKERS[name];
  if (!maker) throw new Error(`No fixture "${name}". Known: ${Object.keys(MAKERS).join(', ')}`);
  const dir = join(root, name);
  rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
  const manifest = await maker(dir);
  writeFileSync(join(dir, 'manifest.json'), JSON.stringify({ ...manifest, made: new Date().toISOString() }, null, 2));
  return manifest;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const [cmd, which = 'all'] = process.argv.slice(2);
  const names = which === 'all' ? Object.keys(MAKERS) : which.split(',');
  for (const n of names) {
    if (cmd === 'make') { const t = Date.now(); await makeFixture(n); console.log(`made ${n} (${Math.round((Date.now() - t) / 1000)} s)`); }
    else if (cmd === 'check') console.log(`${n}: ${JSON.stringify(await checkFixture(n))}`);
    else { console.error('Usage: fixtures.mjs make|check <name|all>'); process.exit(1); }
  }
}
