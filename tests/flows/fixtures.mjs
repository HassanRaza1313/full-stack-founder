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
  if (!existsSync(join(work, 'gh.json'))) writeFileSync(join(work, 'gh.json'), JSON.stringify({ login: 'tester', repos: {}, labels: {}, issues: [] }));
  const sep = process.platform === 'win32' ? ';' : ':';
  const env = { ...ctx.env, FOUNDER_STATE_DIR: join(work, 'state'), FOUNDER_TRIAL_DIR: join(work, 'trial'), FAKEGH_STATE: join(work, 'gh.json'),
    FAKEGH_REMOTES: join(work, 'remotes'), PATH: `${bin}${sep}${ctx.env.PATH ?? ctx.env.Path ?? ''}`, MSYS_NO_PATHCONV: '1', NEXT_TELEMETRY_DISABLED: '1' };
  delete env.Path;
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
  git(dir, 'checkout', '-q', '-B', 'main', ref);
  for (const b of git(dir, 'branch', '--format=%(refname:short)').split(/\r?\n/).filter((b) => b && b !== 'main')) git(dir, 'branch', '-q', '-D', b);
  git(dir, 'remote', 'remove', 'origin');
  for (const [k, v] of Object.entries(state)) setLine(join(dir, 'product', 'STATE.md'), k, v);
  if (Object.keys(state).length) { git(dir, 'add', 'product/STATE.md'); git(dir, 'commit', '-q', '-m', 'State for the test'); }
  if (after) after(dir);
  return dir;
}

export const MAKERS = {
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
