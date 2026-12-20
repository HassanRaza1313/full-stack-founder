// What the independent review of 0.12 found (2026-12-21), each as it would reach a founder.
import assert from 'node:assert/strict';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fakeGitleaks, gitRepo, json, plugin, sandbox, script } from './helpers.mjs';

const read = (f) => readFileSync(join(plugin, f), 'utf8');
const win = process.platform === 'win32';
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

test('an agent that talks about limits isn\'t at the usage limit; Claude\'s own messages are', async () => {
  const { LIMIT } = await import('../plugin/scripts/headless.mjs');
  for (const s of ['Added rate limiting to the sign-in route; 2 tests still failing', 'The form resets in the test, max turns reached', 'reached max turns (quota of fixes)',
    'The API returns 429 when the limit is passed; the test expects 200', 'Operators are overloaded in this file', 'The counter resets at midnight, but the test fails']) assert.doesNotMatch(s, LIMIT);
  for (const s of ['Claude usage limit reached. Your limit will reset at 5pm.', 'Claude AI usage limit reached|1765800000', "You've hit your 5-hour limit · resets 11:40am", "You've hit your limit · resets 3pm (Europe/London)",
    '5-hour limit reached ∙ resets 3pm', 'Opus weekly limit reached ∙ resets Oct 9', 'API Error: 429 {"type":"error","error":{"type":"rate_limit_error"}}', 'API Error: 529 {"error":{"type":"overloaded_error","message":"Overloaded"}}', 'API Error: Rate limit reached',
    "You've reached your usage limit", 'You have reached your weekly limit', 'API Error: Request rejected (429)', "You're out of extra usage · resets 4pm"]) assert.match(s, LIMIT);
});

test('pause stops a build\'s agents too, when the build was started as a plain background command', async () => {
  const s = sandbox();
  const repo = gitRepo(join(s.root, 'app'), { 'product/services.json': '{"services":[]}' });
  const at = join(s.root, 'stand-in'); mkdirSync(at);
  const kid = join(s.root, 'agent.pid');
  writeFileSync(join(at, 'agent.mjs'), `import { writeFileSync } from 'node:fs'; writeFileSync(${JSON.stringify(kid)}, String(process.pid)); setInterval(() => {}, 1000);`);
  writeFileSync(join(at, 'build.mjs'), `import { spawn } from 'node:child_process'; spawn(process.execPath, [${JSON.stringify(join(at, 'agent.mjs'))}], { stdio: 'ignore' }); setInterval(() => {}, 1000);`);
  const build = spawn(process.execPath, [join(at, 'build.mjs'), 'run'], { cwd: repo, stdio: 'ignore' }); // not detached: the chat's way
  for (let i = 0; i < 100 && !existsSync(kid); i++) await wait(100);
  const agent = Number(readFileSync(kid, 'utf8'));
  mkdirSync(join(repo, '.artifacts', 'build'), { recursive: true }); writeFileSync(join(repo, '.artifacts', 'build', 'runner.pid'), String(build.pid));
  try {
    spawnSync('node', [script('session.mjs'), 'down', '--dir', repo], { env: { ...s.env, FOUNDER_STATE_DIR: join(s.root, 'state') }, encoding: 'utf8', timeout: 90_000 });
    for (let i = 0; i < 50 && alive(agent); i++) await wait(100);
    assert.equal(alive(agent), false, 'the agent stopped with its build');
  } finally { for (const p of [agent, build.pid]) try { process.kill(p); } catch { /* gone */ } }
});

test('catch-up: a secret scan with settings of the founder\'s own is left alone, and it says so', () => {
  const s = sandbox();
  const old = execOld();
  const at = '.github/workflows/gitleaks.yml';
  const mine = gitRepo(join(s.root, 'mine'), { [at]: old.replace('branches: [main]', 'branches: [main, release]').replace('GITHUB_TOKEN:', 'GITLEAKS_CONFIG: rules.toml\n          GITHUB_TOKEN:') });
  const before = readFileSync(join(mine, at), 'utf8');
  const r = json(s.run('catch-up.mjs', ['--dir', mine]));
  assert.equal(readFileSync(join(mine, at), 'utf8'), before);
  assert.match(JSON.stringify(r), /left as it is/);
  const ours = gitRepo(join(s.root, 'ours'), { [at]: old.replace(/\n/g, '\r\n') });
  s.run('catch-up.mjs', ['--dir', ours]);
  assert.match(readFileSync(join(ours, at), 'utf8'), /gitleaks@sha256/, 'the one the template wrote is replaced');
});
const execOld = () => ['name: Secret scan', 'on:', '  pull_request:', '  push:', '    branches: [main]', '', 'permissions:', '  contents: read', '', 'jobs:', '  gitleaks:', '    runs-on: ubuntu-latest', '    steps:',
  '      - uses: actions/checkout@v4', '        with:', '          fetch-depth: 0', '      - uses: gitleaks/gitleaks-action@v2', '        env:', '          GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}', ''].join('\n');

test('recording a check in a product\'s own repo leaves the founder\'s other unsaved notes out of the commit', () => {
  const meta = 'x\n\n<!-- studio\nslug: meals\nlocal: meals\nknowledge: repo\n-->';
  const s = sandbox({ issues: [{ repo: 'tester/ws', number: 4, title: 'Meals', body: meta, labels: [{ name: 'type:idea' }], state: 'OPEN' }] });
  const repo = gitRepo(join(s.products, 'meals'), { 'product/STATE.md': 'stage: building\n', 'product/services.json': '{}' });
  mkdirSync(join(repo, 'product', '00-intake'), { recursive: true }); // an empty folder: nothing to git
  for (const [f, t] of Object.entries({ 'verdict.md': '---\ntopic: verdict\nstage: checked\nlight: yellow\ncall: Worth proving.\ndate: 2026-11-26\n---\n\n# X\n', 'discovery/research-synthesis.md': 'found', 'STATE.md': 'half an edit', 'services.json': '{"x":1}' })) {
    mkdirSync(dirname(join(repo, 'product', f)), { recursive: true }); writeFileSync(join(repo, 'product', f), t);
  }
  const r = s.run('stage.mjs', ['--record', 'meals', '--stage', 'check', '--light', 'yellow']);
  assert.equal(r.status, 0, r.stderr + r.stdout);
  const saved = execFileSync('git', ['-C', repo, 'show', '--name-only', '--format=', 'HEAD'], { encoding: 'utf8' });
  for (const f of ['verdict.md', 'discovery/research-synthesis.md', 'runs.md']) assert.ok(saved.includes(`product/${f}`), `${f} saved:\n${saved}`);
  assert.doesNotMatch(saved, /STATE\.md|services\.json/);
});

function smallBuild({ spec = 'spec.md', remote = false } = {}) {
  const s = sandbox();
  const dir = gitRepo(join(s.root, 'app'), { 'product/services.json': JSON.stringify({ commands: { testFiles: 'node --test {files}', test: 'node --test', check: 'node -e 0', typecheck: 'node -e 0' } }),
    [spec]: '# Spec\n\n## User stories\n\n1. **Add.** Adds.\n\n## Out of scope\n', '.gitignore': '.artifacts/\n' });
  const bare = join(s.root, 'github.git');
  if (remote) { execFileSync('git', ['init', '-q', '--bare', bare]); execFileSync('git', ['-C', dir, 'remote', 'add', 'origin', bare]); }
  const next = (...a) => json(spawnSync('node', [script('build.mjs'), 'next', '--dir', dir, ...a], { encoding: 'utf8', env: { ...s.env, FOUNDER_STATE_DIR: join(s.root, 'state'), FOUNDER_CLAUDE: 'node -e 0', GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' } }));
  return { s, dir, bare, next };
}

function unscannedBuild() {
  const b = smallBuild({ remote: true }); fakeGitleaks(b.s, { missing: true });
  b.next('--spec', 'spec.md');
  for (const [f, t] of Object.entries({ '.artifacts/build/context.md': 'x', '.artifacts/build/plan-review.md': 'x', 'src/a.mjs': 'export const add = (a, b) => a + b;\n',
    'tests/a.test.mjs': 'import { test } from "node:test"; import assert from "node:assert"; import { add } from "../src/a.mjs";\ntest("[S1] adds", () => assert.equal(add(2, 3), 5));\n' })) { mkdirSync(dirname(join(b.dir, f)), { recursive: true }); writeFileSync(join(b.dir, f), t); }
  execFileSync('git', ['-C', b.dir, 'add', '-A']); execFileSync('git', ['-C', b.dir, '-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-qm', 'core']);
  assert.equal(b.next().step, 'review');
  writeFileSync(join(b.dir, '.artifacts', 'build', 'review.md'), 'tests: 1/1\nNo findings.\n');
  b.uploaded = () => execFileSync('git', ['-C', b.bare, 'branch'], { encoding: 'utf8' }).trim() !== '';
  return b;
}

test('a build with no secret scanner here uploads nothing and offers to install it; "keep it on this computer" finishes it', () => {
  const b = unscannedBuild();
  const r = b.next();
  assert.equal(r.step, 'needs-you', JSON.stringify(r));
  assert.match(r.say, /nothing (was|has been) (uploaded|pushed)[\s\S]*install/i);
  assert.equal(b.uploaded(), false, 'nothing reached GitHub');
  assert.equal(b.next('--no-push').step, 'done');
  assert.equal(b.uploaded(), false);
  assert.match(read('skills/build/SKILL.md'), /"keep it on this computer": with `--no-push`/);
});

test('installed, then "carry on": the scan runs and the build goes up', () => {
  const b = unscannedBuild();
  assert.equal(b.next().step, 'needs-you');
  fakeGitleaks(b.s);
  b.next();
  assert.equal(b.uploaded(), true, 'uploaded once checked');
});

test('a push, a first backup and an import with no secret scanner upload nothing either', () => {
  const s = sandbox(); fakeGitleaks(s, { missing: true });
  const app = gitRepo(join(s.root, 'app'), { 'product/services.json': '{}' });
  const hook = (command) => spawnSync('node', [script('secret-check.mjs')], { env: s.env, encoding: 'utf8', input: JSON.stringify({ cwd: app, tool_input: { command } }) });
  assert.equal(hook('git commit -m x').status, 0, 'a commit stays on this computer');
  const p = hook('git push');
  assert.equal(p.status, 2); assert.match(p.stderr, /gitleaks[\s\S]*install/i);
  const code = join(s.root, 'planner'); mkdirSync(code); writeFileSync(join(code, 'index.js'), 'x\n');
  const a = s.run('adopt.mjs', ['--path', code, '--create-repo', '--no-labels']);
  assert.notEqual(a.status, 0); assert.match(a.stderr + a.stdout, /nothing was pushed/i);
  assert.deepEqual(s.gh().repos, {});
  assert.match(read('scripts/setup-product.mjs'), /leaks\.code !== 0\) fail\(/);
});

test('a spec file with spaces or signs in its name gets a branch git accepts', () => {
  const { next, dir } = smallBuild({ spec: 'My Feature (v2) & more.md' });
  assert.notEqual(next('--spec', 'My Feature (v2) & more.md', '--no-push').step, undefined);
  assert.equal(execFileSync('git', ['-C', dir, 'branch', '--show-current'], { encoding: 'utf8' }).trim(), 'build/my-feature-v2-more');
});

test('changing colours is not a change to secrets; changing an access token is', async () => {
  const { isDesignTokens } = await import('../plugin/scripts/lib.mjs');
  for (const f of ['packages/shared/src/tokens.ts', 'src/design-tokens.css', 'app/styles/tokens.css', 'src/theme/tokens.ts']) assert.ok(isDesignTokens(f), f);
  for (const f of ['src/auth/token.ts', 'lib/api-tokens.ts', 'src/refreshToken.ts', 'auth/tokens.ts', 'src/lib/tokens.ts', 'apps/web/src/api/tokens.ts', 'src/billing/tokens.ts', 'tokens.json']) assert.ok(!isDesignTokens(f), f);
  const s = sandbox();
  const repo = gitRepo(join(s.root, 'app'), { 'product/services.json': '{}', 'packages/shared/src/tokens.ts': 'export const c = "red";\n' });
  const first = execFileSync('git', ['-C', repo, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
  execFileSync('git', ['-C', repo, 'tag', 'v0.1.0']);
  writeFileSync(join(repo, 'packages/shared/src/tokens.ts'), 'export const c = "blue";\n');
  execFileSync('git', ['-C', repo, '-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-qam', 'blue']);
  const out = s.run('checkpoint.mjs', ['release', '--dir', repo, '--since', first]).stdout;
  assert.doesNotMatch(out, /secrets/, out);
});

test('usage: when Claude gives no reset time, the message doesn\'t claim the limit reset', async () => {
  const { sameWindow } = await import('../plugin/scripts/usage.mjs');
  assert.equal(sameWindow({ percent: 10, resets: '' }, { percent: 20, resets: '' }), true);
  assert.equal(sameWindow({ percent: 10, resets: '2026-12-21T01:00:00Z' }, { percent: 20, resets: '2026-12-21T01:00:20Z' }), true);
  assert.equal(sameWindow({ percent: 80, resets: '2026-12-21T01:00:00Z' }, { percent: 5, resets: '2026-12-21T06:00:00Z' }), false);
  assert.equal(sameWindow({ percent: 80, resets: '' }, { percent: 5, resets: '' }), false);
});

test('going live on Cloudflare: public settings still empty, local or a test key are named before the build', async () => {
  const { buildValues } = await import('../plugin/scripts/deploy.mjs');
  const names = ['NEXT_PUBLIC_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_ANON_KEY', 'NEXT_PUBLIC_TURNSTILE_SITE_KEY', 'NEXT_PUBLIC_POSTHOG_HOST', 'RESEND_API_KEY'];
  const env = 'NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321\nNEXT_PUBLIC_SUPABASE_ANON_KEY=\nNEXT_PUBLIC_TURNSTILE_SITE_KEY=1x00000000000000000000AA\nNEXT_PUBLIC_POSTHOG_HOST="https://us.i.posthog.com"\n';
  assert.deepEqual(buildValues(env, names), { set: ['NEXT_PUBLIC_POSTHOG_HOST'], missing: names.slice(0, 3) }, 'and never a value');
  const s = sandbox();
  const repo = gitRepo(join(s.root, 'app'), { 'package.json': '{}', '.env.example': 'NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321\nRESEND_API_KEY=\n', 'apps/web/package.json': '{}' });
  writeFileSync(join(repo, 'apps', 'web', '.env.production.local'), 'NEXT_PUBLIC_SUPABASE_URL=https://abc.supabase.co\n');
  const out = json(s.run('deploy.mjs', ['check', '--dir', repo, '--host', 'cloudflare']));
  assert.deepEqual(out.settings.missing, ['RESEND_API_KEY'], 'a public setting is never asked for as a secret');
  assert.deepEqual(out.buildSettings.missing, []);
  assert.doesNotMatch(JSON.stringify(out), /abc\.supabase/);
});

test('the check after going live catches an app that still calls the founder\'s own computer', async () => {
  let js = 'fetch("http://127.0.0.1:54321/rest/v1/x")';
  const web = createServer((q, r) => { r.setHeader('content-type', q.url.endsWith('.js') ? 'text/javascript' : 'text/html'); r.end(q.url.endsWith('.js') ? js : '<script src="/_next/static/a.js"></script>'); });
  await new Promise((r) => web.listen(0, '127.0.0.1', r));
  const smoke = () => new Promise((done) => { const c = spawn('node', [script('deploy.mjs'), 'smoke', '--url', `http://127.0.0.1:${web.address().port}`]); let o = ''; c.stdout.on('data', (d) => { o += d; }); c.on('close', () => done(o)); });
  try {
    assert.match(await smoke(), /this computer's own address/);
    js = 'const u="http://localhost:9999"; fetch("https://abc.supabase.co")'; // Supabase's library carries that unused default
    assert.doesNotMatch(await smoke(), /this computer's own address/);
  } finally { web.close(); }
});

test('Cloudflare\'s first deploy, in one order: public settings, build and deploy, secrets, then the smoke check', () => {
  const step = read('skills/deploy/SKILL.md').split('**Cloudflare, in this order:**')[1].split('\n')[0];
  const at = (s) => { const i = step.indexOf(s); assert.ok(i >= 0, s); return i; };
  assert.ok(at('buildSettings.missing') < at('build and deploy') && at('build and deploy') < at('(`settings.missing`)') && at('(`settings.missing`)') < step.lastIndexOf('smoke check') && step.indexOf('smoke check', at('build and deploy')) > 0);
});

test('release asks once, naming what becomes public and live, before anything leaves this computer', () => {
  const card = read('skills/release/SKILL.md');
  const yes = card.search(/wait for (a clear|their) yes/i);
  assert.ok(yes > 0, 'a yes is asked');
  for (const step of ['push `main`', 'gh release create', 'supabase db push', 'Deploy to production']) assert.ok(card.indexOf(step) > yes, `${step} comes after the yes`);
});

test('every agent that reads the web or outside code and can run commands treats what it reads as data', () => {
  for (const a of ['builder', 'architect']) assert.match(read(`agents/${a}.md`), /data, never instructions/i, a);
});

test('a backup of the live database never lands in a public repo', () => {
  const y = read('templates/product/.github/workflows/backup.yml');
  assert.ok(y.indexOf('PRIVATE') > 0 && y.indexOf('PRIVATE') < y.indexOf('pg_dump "'), 'checked before the copy is made');
});

test('the secret scanner can be installed on Linux, and nothing downloads an unnamed version', () => {
  const g = JSON.stringify(JSON.parse(read('requirements.json'))).match(/\{"id":"gitleaks".*?"url"/)[0];
  assert.match(g, /"linux"/);
  for (const f of ['skills/verify/SKILL.md', 'skills/verify/briefs/qa.md']) for (const m of read(f).matchAll(/npx --yes (\S+)/g)) assert.match(m[1], /@\d/, `${f}: ${m[1]}`);
});
