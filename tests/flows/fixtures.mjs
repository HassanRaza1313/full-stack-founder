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
