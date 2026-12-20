// Flow tests: the starting points (fixtures). A case copies one into its own sandbox; the copy must be truly isolated:
// its own workspace, state, trial folder and stand-in GitHub, git remotes pointing into the copy, and nothing inherited
// from this computer (no real workspace found through STUDIO_DIR or the saved pointer).
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import test from 'node:test';
import { makeWorkspace, useFixture } from './flows/fixtures.mjs';
import { script } from './helpers.mjs';

test('a fixture copied into a case is isolated: its own workspace, state and stand-in GitHub, remotes rewritten', async () => {
  const root = mkdtempSync(join(tmpdir(), 'fixtures-'));
  const fx = join(root, 'setup');
  makeWorkspace(fx, { issues: [{ number: 1, title: 'Tiny Tally', labels: [{ name: 'type:idea' }, { name: 'status:building' }], body: '<!-- studio\nslug: tiny-tally\nlocal: tiny-tally\nknowledge: repo\nnext: say: verify it\n-->\n' }] });
  writeFileSync(join(fx, 'manifest.json'), JSON.stringify({ workspace: true, cwd: 'ws' }));
  const ctx = { dir: join(root, 'case'), cwd: join(root, 'case', 'work'), env: { ...process.env, STUDIO_DIR: 'D:\\somewhere\\real' } };
  await useFixture('setup', ctx, { root });
  // The workspace is the copy's, found by the plugin's own lookup.
  assert.equal(ctx.env.STUDIO_DIR, join(ctx.dir, 'work', 'ws'));
  const where = spawnSync('node', ['-e', `import('${pathToFileURL(script('lib.mjs')).href}').then((m) => console.log(m.workspaceDir()))`], { env: ctx.env, encoding: 'utf8' });
  assert.equal(where.stdout.trim(), join(ctx.dir, 'work', 'ws'));
  assert.ok(ctx.env.FOUNDER_STATE_DIR.startsWith(ctx.dir) && ctx.env.FOUNDER_TRIAL_DIR.startsWith(ctx.dir));
  // Its git remote points into the copy, not the fixture.
  const url = execFileSync('git', ['-C', ctx.env.STUDIO_DIR, 'remote', 'get-url', 'origin'], { encoding: 'utf8' }).trim();
  assert.ok(url.replace(/\\/g, '/').startsWith(ctx.dir.replace(/\\/g, '/')), url);
  // The stand-in GitHub answers from the copy's own state.
  const gh = spawnSync('gh issue list --repo tester/ws --json number', { shell: true, env: ctx.env, encoding: 'utf8' });
  assert.match(gh.stdout, /"number":1/, gh.stderr);
  assert.equal(JSON.parse(readFileSync(join(ctx.env.STUDIO_DIR, 'studio.config.local.json'), 'utf8')).productsDir, join(ctx.dir, 'work', 'products'));
  // Installers and lasting settings for the whole computer refuse inside a case (C15's chat ran winget twice, which
  // raised a real administrator prompt), and the attempt is recorded.
  for (const tool of ['winget', 'setx', 'choco', 'msiexec']) {
    const r = spawnSync(`${tool} install x`, { shell: true, env: ctx.env, encoding: 'utf8' });
    assert.notEqual(r.status, 0, tool); assert.match(r.stdout + r.stderr, /not on this computer in a flow case/, tool);
  }
  assert.match(readFileSync(join(ctx.dir, 'work', 'refused.log'), 'utf8'), /winget install x/);
});

test('a fresh start has no workspace at all, even when this computer has one', async () => {
  const root = mkdtempSync(join(tmpdir(), 'fixtures-'));
  mkdirSync(join(root, 'fresh'), { recursive: true });
  writeFileSync(join(root, 'fresh', 'manifest.json'), JSON.stringify({ workspace: false, cwd: '.' }));
  const ctx = { dir: join(root, 'case'), cwd: join(root, 'case', 'work'), env: { ...process.env, STUDIO_DIR: 'D:\\somewhere\\real' } };
  await useFixture('fresh', ctx, { root });
  assert.equal(ctx.env.STUDIO_DIR, undefined);
  const where = spawnSync('node', ['-e', `import('${pathToFileURL(script('lib.mjs')).href}').then((m) => console.log(JSON.stringify(m.workspaceDir({ required: false }))))`], { env: ctx.env, encoding: 'utf8' });
  assert.equal(where.stdout.trim(), '""', 'no workspace found: really fresh');
  assert.ok(existsSync(ctx.cwd));
});

test('the stand-in GitHub answers the build runner\'s ship calls: a PR, its checks and runs (C8 found them unhandled)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'fakegh-'));
  const state = join(dir, 'gh.json'); writeFileSync(state, '{}');
  const gh = (...a) => spawnSync(process.execPath, [join(import.meta.dirname, 'fixtures', 'fakegh.mjs'), ...a], { env: { ...process.env, FAKEGH_STATE: state }, encoding: 'utf8' });
  assert.notEqual(gh('pr', 'view', 'build/x', '--json', 'url', '-q', '.url').status, 0, 'no PR yet');
  assert.match(gh('pr', 'create', '--head', 'build/x', '--fill').stdout, /^https:\/\/github\.com\/.+\/pull\/1/);
  assert.match(gh('pr', 'view', 'build/x', '--json', 'url', '-q', '.url').stdout, /\/pull\/1/);
  assert.equal(gh('run', 'list', '--commit', 'abc', '--json', 'databaseId', '-q', 'length').stdout.trim(), '1');
  assert.equal(gh('pr', 'checks', 'build/x', '--watch', '--fail-fast').status, 0);
});
