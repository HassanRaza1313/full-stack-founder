// When things go wrong on a founder's computer (rollout checks, 2026-12-22): odd folder names, GitHub away or signed
// out, a setup cut off half-way. Each must end in work kept and words that say what to do, never a stack trace.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { fakeGitleaks, gitRepo, json, sandbox, script } from './helpers.mjs';

const who = { GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' };
const issue = (slug, title) => ({ repo: 'tester/ws', number: 1, title, body: `<!-- studio\nslug: ${slug}\n-->\n`, labels: [{ name: 'type:idea' }], state: 'OPEN', updatedAt: new Date().toISOString() });
const go = (s, name, args, cwd) => spawnSync('node', [script(name), ...args], { env: { ...s.env, ...who }, encoding: 'utf8', cwd: cwd ?? s.root });
const noTrace = (r, what) => assert.doesNotMatch(r.stdout + r.stderr, /\n\s+at .+:\d+:\d+|node:internal|TypeError|ReferenceError/, `${what}: ${r.stderr.slice(0, 600)}`);

/** Custom-stack products set up without downloads: the studio files only. */
function custom(s, slug, name) {
  const idea = join(s.ws, 'ideas', slug, '04-product'); mkdirSync(idea, { recursive: true });
  writeFileSync(join(idea, 'architecture.md'), '---\nstack: custom\n---\n# How it is built\nGo.\n');
  return (...extra) => go(s, 'setup-product.mjs', ['--slug', slug, '--name', name, ...extra]);
}

test('a products folder with spaces, accents and an apostrophe: set up, saved, scanned and paused like any other', () => {
  const s = sandbox({ issues: [issue('planner', "Émile & Co's Planner")] }); fakeGitleaks(s);
  const home = join(s.root, "Café d'Émile (été) 日本"); mkdirSync(home);
  writeFileSync(join(s.ws, 'studio.config.local.json'), JSON.stringify({ productsDir: home }));
  const r = custom(s, 'planner', "Émile & Co's Planner")('--no-repo');
  assert.equal(r.status, 0, r.stderr + r.stdout);
  const repo = join(home, 'emile-co-s-planner');
  assert.match(readFileSync(join(repo, 'product', 'STATE.md'), 'utf8'), /./);
  assert.equal(execFileSync('git', ['-C', repo, 'status', '--porcelain'], { encoding: 'utf8' }), '', 'all saved');
  const st = go(s, 'state.mjs', ['set', 'next=say: spec it', '--commit', 'next step'], repo); assert.equal(st.status, 0, st.stderr + st.stdout);
  const where = go(s, 'where.mjs', [], repo); assert.equal(where.status, 0, where.stderr);
  const down = go(s, 'session.mjs', ['down', '--dir', repo]); noTrace(down, 'pause'); assert.equal(down.status, 0, down.stderr);
  writeFileSync(join(repo, 'pay.js'), 'const key = "sk_live_TESTKEY";\n'); execFileSync('git', ['-C', repo, 'add', 'pay.js']);
  const hook = spawnSync('node', [script('secret-check.mjs')], { env: s.env, encoding: 'utf8', input: JSON.stringify({ cwd: repo, tool_input: { command: 'git commit -m pay' } }) });
  assert.equal(hook.status, 2, 'the key is caught there too');
});

for (const [name, says] of [
  ['GitHub can\'t be reached', 'error connecting to api.github.com\ncheck your internet connection or https://githubstatus.com'],
  ['the GitHub sign-in ran out', 'HTTP 401: Bad credentials (https://api.github.com/graphql)\nTry authenticating with:  gh auth login'],
]) test(`${name}: the brief still answers, and saving a check keeps the work and says so plainly`, () => {
  const s = sandbox({ issues: [] });
  const broken = join(s.root, 'bin', 'broken.mjs'); writeFileSync(broken, `process.stderr.write(${JSON.stringify(says)}); process.exit(1);`);
  writeFileSync(join(s.root, 'bin', 'gh.cmd'), `@node "${broken}" %*\r\n`); writeFileSync(join(s.root, 'bin', 'gh'), `#!/bin/sh\nexec node "${broken}" "$@"\n`, { mode: 0o755 });
  const b = go(s, 'brief.mjs', []); noTrace(b, 'brief'); assert.equal(b.status, 0, b.stderr); assert.equal(json(b).ghOk, false);
  const verdict = join(s.ws, 'ideas', 'meals', 'verdict.md'); mkdirSync(join(s.ws, 'ideas', 'meals'), { recursive: true });
  writeFileSync(verdict, '---\ntopic: verdict\nstage: checked\nlight: yellow\ncall: Worth proving.\ndate: 2026-12-22\n---\n\n# X\n');
  const r = go(s, 'stage.mjs', ['--record', 'meals', '--stage', 'check', '--light', 'yellow']);
  noTrace(r, 'stage'); assert.notEqual(r.status, 0); assert.ok(existsSync(verdict));
  assert.match(r.stderr + r.stdout, /internet|sign(ed)? in|gh auth login/i, r.stderr);
  for (const [f, a] of [['adopt.mjs', ['--path', s.ws, '--dry-run']], ['issues.mjs', []], ['checkpoint.mjs', ['release', '--dir', s.ws]]]) noTrace(go(s, f, a), f);
});

test('a setup cut off half-way: saying it again moves the half-made folder aside and starts over; a finished product is never touched', () => {
  const s = sandbox({ issues: [issue('scores', 'Scores')] }); fakeGitleaks(s);
  const setup = custom(s, 'scores', 'Scores');
  const half = join(s.products, 'scores'); 
  const cut = go(s, 'setup-product.mjs', ['--slug', 'scores', '--name', 'Scores', '--no-repo', '--stack', 'custom']);
  assert.equal(cut.status, 0, cut.stderr);
  writeFileSync(join(half, 'mine.txt'), 'x');
  const again = setup('--no-repo'); assert.notEqual(again.status, 0, 'finished: refused'); assert.ok(existsSync(join(half, 'mine.txt')));
  writeFileSync(join(half, '.setup-unfinished'), '999999999'); // the mark setup leaves until its last step
  const r = setup('--no-repo');
  assert.equal(r.status, 0, r.stderr + r.stdout);
  assert.ok(existsSync(join(half, 'product', 'STATE.md')) && !existsSync(join(half, 'mine.txt')) && !existsSync(join(half, '.setup-unfinished')), 'a fresh product');
  const aside = readdirSync(s.products).find((d) => d.startsWith('scores-unfinished'));
  assert.ok(aside && existsSync(join(s.products, aside, 'mine.txt')), 'the old folder is kept beside it');
});

test('setup is cut while saving to GitHub: the research is still in the workspace, and "back it up" finishes the job', () => {
  const s = sandbox({ issues: [issue('scores', 'Scores')] }); fakeGitleaks(s);
  const setup = custom(s, 'scores', 'Scores');
  const gh = join(s.root, 'bin', 'gh.mjs'); const real = process.platform === 'win32' ? 'gh.cmd' : 'gh';
  const good = readFileSync(join(s.root, 'bin', real), 'utf8');
  writeFileSync(gh, 'process.stderr.write("error connecting to api.github.com"); process.exit(1);');
  writeFileSync(join(s.root, 'bin', real), process.platform === 'win32' ? `@node "${gh}" %*\r\n` : `#!/bin/sh\nexec node "${gh}" "$@"\n`, { mode: 0o755 });
  const r = setup('--stack', 'custom'); assert.notEqual(r.status, 0); noTrace(r, 'setup');
  assert.ok(existsSync(join(s.ws, 'ideas', 'scores', '04-product', 'architecture.md')), 'nothing left the workspace');
  writeFileSync(join(s.root, 'bin', real), good, { mode: 0o755 });
  const p = setup('--publish'); assert.equal(p.status, 0, p.stderr + p.stdout);
  assert.ok(existsSync(join(s.ws, 'ideas', 'scores', 'MOVED.md')));
});

test('a name with no Latin letters gets the idea\'s own folder name, never the products folder itself', () => {
  const s = sandbox({ issues: [issue('recipes', '料理帳')] });
  const r = custom(s, 'recipes', '料理帳')('--no-repo');
  assert.equal(r.status, 0, r.stderr + r.stdout); assert.ok(existsSync(join(s.products, 'recipes', '.git')));
});

/** gh that makes the repo and its remote, then loses the connection before the upload; `heal()` brings it back. */
function pushFails(s) {
  const real = join(s.root, 'bin', process.platform === 'win32' ? 'gh.cmd' : 'gh'); const good = readFileSync(real, 'utf8');
  const js = join(s.root, 'bin', 'cut.mjs');
  writeFileSync(js, `import { spawnSync } from 'node:child_process'; const a = process.argv.slice(2);
if (a[0] === 'repo' && a[1] === 'create') { spawnSync('git', ['remote', 'add', 'origin', process.env.CUT_REMOTE]); process.stderr.write('error connecting to github.com'); process.exit(1); }
process.stderr.write('error connecting to api.github.com'); process.exit(1);`);
  const bare = join(s.root, 'remote.git'); execFileSync('git', ['init', '-q', '--bare', '-b', 'main', bare]); s.env.CUT_REMOTE = bare;
  writeFileSync(real, process.platform === 'win32' ? `@node "${js}" %*\r\n` : `#!/bin/sh\nexec node "${js}" "$@"\n`, { mode: 0o755 });
  return { bare, heal: () => writeFileSync(real, good, { mode: 0o755 }) };
}

test('the connection drops after GitHub made the repo: --publish finishes everything setup had left, once', () => {
  const s = sandbox({ issues: [issue('scores', 'Scores')] }); fakeGitleaks(s);
  const media = join(s.root, 'media'); mkdirSync(media);
  writeFileSync(join(s.ws, 'studio.config.local.json'), JSON.stringify({ productsDir: s.products, driveRoot: media }));
  const setup = custom(s, 'scores', 'Scores'); const cut = pushFails(s);
  const r = setup(); assert.notEqual(r.status, 0); noTrace(r, 'setup');
  assert.ok(existsSync(join(s.ws, 'ideas', 'scores', '04-product', 'architecture.md')), 'nothing left the workspace');
  cut.heal();
  const p = setup('--publish'); assert.equal(p.status, 0, p.stderr + p.stdout);
  assert.match(execFileSync('git', ['-C', cut.bare, 'log', '--oneline', 'main'], { encoding: 'utf8' }), /Set up Scores/, 'uploaded');
  assert.ok(existsSync(join(s.ws, 'ideas', 'scores', 'MOVED.md')) && existsSync(join(media, 'Scores', 'Brand')), 'research and media folder');
  assert.match(s.gh().issues[0].body, /repo: tester\/scores[\s\S]*next: say: spec it|next: say: spec it[\s\S]*repo: tester\/scores/);
  const again = setup('--publish'); assert.notEqual(again.status, 0); assert.match(again.stderr, /already on GitHub/);
});

test('the first upload is scanned like every other: a key in the product\'s files stops it, and nothing leaves', () => {
  const s = sandbox({ issues: [issue('scores', 'Scores')] }); fakeGitleaks(s, { broken: true });
  const r = custom(s, 'scores', 'Scores')();
  assert.notEqual(r.status, 0); assert.match(r.stderr, /couldn't run, so nothing was pushed/);
  assert.ok(!(s.gh().calls ?? []).some((c) => c.startsWith('repo create')), 'no repo made');
  assert.ok(existsSync(join(s.products, 'scores', '.git')) && existsSync(join(s.ws, 'ideas', 'scores', '04-product')), 'the work is kept');
});

test('a half-made setup from before the computer restarted is not "still running", even if its process number was reused', async () => {
  const { utimesSync } = await import('node:fs');
  const s = sandbox({ issues: [issue('scores', 'Scores')] });
  const half = join(s.products, 'scores'); mkdirSync(half, { recursive: true });
  writeFileSync(join(half, '.setup-unfinished'), String(process.pid)); // a process that is running now
  const setup = custom(s, 'scores', 'Scores');
  const busy = setup('--no-repo'); assert.notEqual(busy.status, 0); assert.match(busy.stderr, /still being set up/);
  utimesSync(join(half, '.setup-unfinished'), 1000, 1000);
  const r = setup('--no-repo'); assert.equal(r.status, 0, r.stderr);
});
