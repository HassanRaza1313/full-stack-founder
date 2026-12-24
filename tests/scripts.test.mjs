// The other scripts: environment setup, intake, the brief, knowledge folders, pinned skills, the demo recorder, the index.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { gitRepo, json, plugin, sandbox, script } from './helpers.mjs';

const write = (root, files) => { for (const [f, b] of Object.entries(files)) { mkdirSync(join(root, f, '..'), { recursive: true }); writeFileSync(join(root, f), b); } };

test('env detect: each part of a mixed stack, its commands run in its own folder', () => {
  const s = sandbox();
  const code = join(s.root, 'mixed');
  write(code, {
    'backend/pyproject.toml': '[project]\nname="x"\ndependencies=["fastapi"]\n[dependency-groups]\ndev=["pytest>=8", "ruff>=0.5"]\n[tool.uv]\n', 'backend/uv.lock': '', 'backend/tests/test_a.py': '',
    'frontend/package.json': JSON.stringify({ scripts: { dev: 'vite', test: 'vitest', lint: 'eslint .' }, devDependencies: { vite: '5' } }),
    'deploy/compose.yaml': 'services: {}\n',
  });
  const r = json(s.run('env.mjs', ['detect', '--dir', code]));
  assert.equal(r.commands.install, '(cd backend && uv sync --frozen --inexact) && (cd frontend && npm install)');
  assert.equal(r.commands.test, '(cd backend && uv run pytest -q) && (cd frontend && npm run test)');
  assert.equal(r.commands.check, '(cd backend && uv run ruff check .) && (cd frontend && npm run lint)');
  assert.equal(r.commands.dev, '(cd frontend && npm run dev)');
  assert.equal(r.services[0].use, 'docker');
});

test('env detect --write keeps values already in services.json', () => {
  const s = sandbox();
  const code = join(s.root, 'app');
  write(code, { 'package.json': JSON.stringify({ scripts: { dev: 'next dev' }, dependencies: { next: '15' } }) });
  const file = join(s.root, 'services.json');
  writeFileSync(file, JSON.stringify({ services: [], commands: { dev: './run.sh dev' } }));
  s.run('env.mjs', ['detect', '--dir', code, '--write', file]);
  const sv = JSON.parse(readFileSync(file, 'utf8'));
  assert.equal(sv.commands.dev, './run.sh dev');
  assert.equal(sv.commands.url, 'http://localhost:3000');
});

test('env check: a Python environment moved from another folder is caught, with its fix', () => {
  const s = sandbox();
  const code = join(s.root, 'py');
  const site = process.platform === 'win32' ? '.venv/Lib/site-packages' : '.venv/lib/python3.12/site-packages';
  write(code, { 'pyproject.toml': '[project]\nname="x"\n[tool.uv]\n', 'uv.lock': '', [`${site}/__editable__.x.pth`]: process.platform === 'win32' ? 'C:\\gone\\old\\src\n' : '/gone/old/src\n' });
  const r = json(s.run('env.mjs', ['check', '--dir', code]));
  const moved = r.issues.find((i) => i.kind === 'moved-environment');
  assert.ok(moved, JSON.stringify(r.issues));
  assert.match(moved.fix, /--reinstall/);
});

test('env test: runs the tests once and counts them (node --test output)', () => {
  const s = sandbox();
  const code = join(s.root, 'nodeapp');
  write(code, { 'package.json': JSON.stringify({ type: 'module', scripts: { test: 'node --test' } }), 'test/a.test.js': "import { test } from 'node:test';\ntest('a', () => {});\ntest('b', () => {});\n" });
  const r = json(s.run('env.mjs', ['test', '--dir', code]));
  assert.equal(r.ok, true, r.tail);
  assert.equal(r.passed, 2);
  assert.ok(r.log.includes('.artifacts') && existsSync(r.log), 'the full log is saved under .artifacts/');
  assert.equal(r.tail, undefined, 'a passing run prints no log tail');
});

test('env test: a failing run names the failing test, not the whole log', () => {
  const s = sandbox();
  const code = join(s.root, 'failapp');
  write(code, { 'package.json': JSON.stringify({ type: 'module', scripts: { test: 'node --test' } }), 'test/a.test.js': "import { test } from 'node:test';\nimport assert from 'node:assert';\ntest('adds up', () => assert.equal(1 + 1, 3));\n" });
  const r = json(s.run('env.mjs', ['test', '--dir', code]));
  assert.equal(r.ok, false);
  assert.ok(r.failing.some((l) => /adds up|AssertionError/.test(l)), JSON.stringify(r.failing));
});

test('where: a product repo finds its knowledge folder in the workspace', () => {
  const s = sandbox();
  const repo = join(s.products, 'pubapp'); mkdirSync(repo, { recursive: true });
  write(join(s.ws, 'products', 'pubapp', 'product'), { 'services.json': '{"services":[]}' });
  const r = json(s.run('where.mjs', ['--dir', repo]));
  assert.equal(r.knowledge, join(s.ws, 'products', 'pubapp', 'product'));
  assert.equal(r.knowledgeRepo, s.ws);
  const none = json(s.run('where.mjs', ['--dir', join(s.root)]));
  assert.equal(none.knowledge, null);
});

test('intake: copies plans and documents (Word too), gathers TODOs, never moves the originals', () => {
  const s = sandbox();
  const code = join(s.root, 'proj'); const out = join(s.root, 'k');
  write(code, { 'plan.md': '# plan', 'README.md': '# readme', 'docs/spec/Idea.docx': 'binary', 'notes/random.md': 'n', 'src/a.ts': 'x // TODO: retry on failure\n', 'node_modules/p/plan.md': 'no' });
  const r = json(s.run('intake.mjs', ['--dir', code, '--out', out]));
  assert.deepEqual([...r.copied].sort(), ['docs/spec/Idea.docx', 'notes/random.md', 'plan.md']);
  assert.equal(r.todos, 1);
  assert.ok(existsSync(join(code, 'plan.md')), 'the original stays');
  const manifest = readFileSync(join(out, '00-intake', 'existing-ideas', 'MANIFEST.md'), 'utf8');
  assert.match(manifest, /inputs for the brief/i);
});

test('brief: a folder-only product is a product; a closed catalog entry is not', () => {
  const meta = (m) => `x\n\n<!-- studio\n${m}\n-->`;
  const s = sandbox({ issues: [
    { repo: 'tester/ws', number: 1, title: 'Vibe App', body: meta('slug: vibe\nlocal: vibe\nknowledge: workspace'), labels: [{ name: 'type:idea' }, { name: 'status:building' }], state: 'OPEN' },
    { repo: 'tester/ws', number: 2, title: 'Old Test', body: meta('slug: old\nrepo: someone/old'), labels: [{ name: 'type:idea' }], state: 'CLOSED' },
    { repo: 'tester/ws', number: 3, title: 'An Idea', body: meta('slug: idea'), labels: [{ name: 'type:idea' }, { name: 'status:new' }], state: 'OPEN' },
  ] });
  write(join(s.ws, 'products', 'vibe', 'product'), { 'STATE.md': 'stage: onboarding\nready: your ideas ✓ · brief —\n\n## Where I left off\n\n- **Last session:** 2026-11-20\n- **Next step:** the brief\n' });
  const r = json(s.run('brief.mjs', []));
  assert.deepEqual(r.products.map((p) => p.name), ['Vibe App']);
  const p = r.products[0];
  assert.equal(p.localOnly, true);
  assert.equal(p.stage, 'onboarding');
  assert.equal(p.lastSession, '2026-11-20');
  assert.match(p.ready, /^your ideas ✓/);
  assert.deepEqual(r.ideas.map((i) => i.title), ['An Idea']);
});

test('knowledge folders: services are found in the workspace for workspace-knowledge products', () => {
  const s = sandbox();
  const repo = join(s.products, 'pubapp'); mkdirSync(repo, { recursive: true });
  write(join(s.ws, 'products', 'pubapp', 'product'), { 'services.json': JSON.stringify({ services: [{ id: 'ollama', start: 'ollama serve', stop: 'ollama stop', check: 'ollama list' }] }) });
  const r = s.run('session.mjs', ['status', '--dir', repo]);
  assert.match(r.stdout + r.stderr, /ollama/);
});

test('every skill the flows name resolves to its pinned copy', () => {
  const names = [...new Set([...readFileSync(join(plugin, 'references', 'skills.md'), 'utf8').matchAll(/`([a-z0-9-]+)`/g)].map((m) => m[1]))]
    .filter((n) => !['impeccable', 'hyperframes', 'brag', 'security-audit', 'compliance-check', 'review-contract', 'triage-nda', 'ticket-triage', 'draft-response', 'kb-article'].includes(n) && !n.startsWith('gsap'));
  const missing = names.filter((n) => spawnSync('node', [script('skill.mjs'), n], { encoding: 'utf8' }).status !== 0);
  assert.deepEqual(missing, []);
});

test('pinned skills match their lock and licences', () => {
  const r = spawnSync('node', [script('vendor.mjs'), 'verify'], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
});

test('demo recorder needs a steps file', () => {
  const r = spawnSync('node', [script('demo-walkthrough.mjs')], { encoding: 'utf8' });
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /--steps/);
});

test('index: results listed by department, newest first', () => {
  const s = sandbox();
  const k = join(s.root, 'prod', 'product');
  write(k, {
    'research/customers/2026-01-01-a.md': '---\ntopic: customers\nsummary: older\nfresh_until: 2020-01-01\n---\n',
    'research/customers/2026-02-01-b.md': '---\ntopic: customers\nsummary: newer\nfresh_until: 2999-01-01\n---\n',
  });
  const r = s.run('index.mjs', [join(s.root, 'prod')]);
  assert.equal(r.status, 0, r.stderr);
  const idx = readFileSync(join(k, 'INDEX.md'), 'utf8');
  assert.ok(idx.indexOf('newer') < idx.indexOf('older'));
  assert.match(idx, /stale/);
});

test('update --hook: one line when a newer release is out, silence otherwise, and an off switch', () => {
  const s = sandbox();
  const hook = (env) => spawnSync('node', [script('update.mjs'), '--hook'], { env: { ...s.env, ...env }, encoding: 'utf8' });
  const { version } = JSON.parse(readFileSync(join(plugin, '.claude-plugin', 'plugin.json'), 'utf8'));
  const out = hook({ FOUNDER_LATEST: '99.0.0' });
  assert.equal(out.status, 0);
  const msg = JSON.parse(out.stdout);
  assert.ok(msg.systemMessage.includes(`99.0.0 is out (you have ${version}). Say "update founder"`), msg.systemMessage);
  assert.equal(msg.hookSpecificOutput.hookEventName, 'SessionStart');
  assert.equal(hook({ FOUNDER_LATEST: version }).stdout, '');
  assert.equal(hook({ FOUNDER_LATEST: '0.0.1' }).stdout, '');
  assert.equal(hook({ FOUNDER_LATEST: '99.0.0', FOUNDER_UPDATE_CHECK: 'off' }).stdout, '');
  writeFileSync(join(s.ws, 'studio.config.local.json'), JSON.stringify({ updateCheck: false }));
  assert.equal(hook({ FOUNDER_LATEST: '99.0.0' }).stdout, '');
});

test('update --hook: a development copy stays quiet and never fails the session', () => {
  const s = sandbox();
  const r = spawnSync('node', [script('update.mjs'), '--hook'], { env: s.env, encoding: 'utf8' });
  assert.equal(r.status, 0);
  assert.equal(r.stdout, '');
});

test('the session-start hook points at a script that exists', () => {
  const hooks = JSON.parse(readFileSync(join(plugin, 'hooks', 'hooks.json'), 'utf8'));
  const files = hooks.hooks.SessionStart.flatMap((h) => h.hooks.map((x) => x.command.match(/\$\{CLAUDE_PLUGIN_ROOT\}\/([^"]+)/)[1]));
  assert.ok(files.length >= 3);
  for (const f of files) assert.ok(existsSync(join(plugin, f)), f);
});

const verdictFile = (stage, light, extra = '') => `---\ntopic: verdict\nstage: ${stage}\nlight: ${light}          # green | yellow | red\n${extra}call: Worth proving as a profile builder.\ndate: 2026-11-26\n---\n\n# X\n`;

test('card: the idea card shows the stage and the verdict at the top of the issue, and rebuilds in place', () => {
  const meta = 'x\n\n<!-- studio\nslug: pm\nnext: say "prove pm" in a new chat\n-->';
  const s = sandbox({ issues: [{ repo: 'tester/ws', number: 7, title: 'PM', body: meta, labels: [{ name: 'type:idea' }, { name: 'status:exploring' }], state: 'OPEN' }] });
  write(join(s.ws, 'ideas', 'pm'), { 'verdict.md': verdictFile('checked', 'yellow') });
  assert.equal(s.run('card.mjs', ['pm']).status, 0);
  let body = s.gh().issues[0].body;
  assert.match(body, /^<!-- card -->\n\*\*Where it stands:\*\* ✅ Idea → ✅ Checked → ⬜ Proven → ⬜ Built → ⬜ Live/);
  assert.match(body, /\*\*Verdict:\*\* 🟡 Worth proving as a profile builder\. · \[read it\]\(https:\/\/github\.com\/tester\/ws\/blob\/main\/ideas\/pm\/verdict\.md\)/);
  assert.match(body, /\*\*Next:\*\* say "prove pm" in a new chat/);
  // Prove: proven, with a score, rebuilt in place (one card, the rest of the body kept).
  write(join(s.ws, 'ideas', 'pm'), { 'verdict.md': verdictFile('proven', 'green', 'score: 7/10\n') });
  const st = s.gh(); st.issues[0].labels = [{ name: 'type:idea' }, { name: 'status:researching' }]; writeFileSync(s.env.FAKEGH_STATE, JSON.stringify(st));
  s.run('card.mjs', ['pm']);
  body = s.gh().issues[0].body;
  assert.equal(body.match(/<!-- card -->/g).length, 1);
  assert.match(body, /✅ Proven → ⬜ Built/);
  assert.match(body, /🟢 Worth proving as a profile builder\. · 7\/10/);
  assert.match(body, /<!-- studio\nslug: pm/);
});

test('card: a parked idea says so, with its reason', () => {
  const s = sandbox({ issues: [{ repo: 'tester/ws', number: 1, title: 'Old', body: 'x\n\n<!-- studio\nslug: old\nreason: too crowded\n-->', labels: [{ name: 'type:idea' }, { name: 'status:parked' }], state: 'OPEN' }] });
  const r = s.run('card.mjs', ['old', '--dry-run']);
  assert.match(r.stdout, /\*\*Parked\*\* \(too crowded\) · ✅ Idea → ⬜ Checked/);
  assert.match(r.stdout, /not checked yet/);
});

test('brief --all: an idea folder reports its verdict', () => {
  const s = sandbox();
  write(join(s.ws, 'ideas', 'pm'), { 'verdict.md': verdictFile('proven', 'green', 'score: 7/10\n') });
  const idea = json(s.run('brief.mjs', ['--all'])).ideaFolders.find((i) => i.slug === 'pm');
  assert.deepEqual(idea.verdict, { stage: 'proven', light: 'green', call: 'Worth proving as a profile builder.', score: '7/10' });
});

const goodVerdict = `---\ntopic: verdict\nstage: checked\nlight: yellow\ncall: Worth proving as a pack plan.\ndate: 2026-12-01\n---\n\n# X · 🟡\n\n**The call:** Real problem; prove the pack plan first.\n\n**What's promising**\n- Common problem ([case for](01-discovery/case-for.md)).\n\n**What's risky**\n- Two apps already exist ([case against](01-discovery/case-against.md)).\n\n**Next:** Say: **prove x**.\n\n<details>${'word '.repeat(400)}</details>\n`;

test('stage --lint: a plain verdict passes; shorthand, missing parts and length are named', () => {
  const s = sandbox();
  const f = join(s.root, 'v.md');
  writeFileSync(f, goodVerdict);
  assert.equal(s.run('stage.mjs', ['--lint', f]).status, 0, 'details are not counted');
  writeFileSync(f, goodVerdict.replace('**What\'s risky**', 'Risks: WTP is unproven (E§4), see [assumption].').replace('light: yellow', 'light: amber') + 'word '.repeat(0));
  const r = s.run('stage.mjs', ['--lint', f]);
  assert.equal(r.status, 1);
  const p = JSON.parse(r.stdout).problems.join(' | ');
  for (const bit of ["missing **What's risky**", 'light: must be', 'WTP', 'E§4', '[assumption]']) assert.ok(p.includes(bit), bit);
  writeFileSync(f, goodVerdict.replace('**The call:** ', `**The call:** ${'long '.repeat(300)}`));
  assert.match(JSON.parse(s.run('stage.mjs', ['--lint', f]).stdout).problems[0], /words above the details/);
});

test('stage --record: one call labels, updates metadata and card, logs, commits only the idea folder', () => {
  const s = sandbox({ issues: [{ repo: 'tester/ws', number: 3, title: 'X', body: 'x\n\n<!-- studio\nslug: x\nnext: old\n-->', labels: [{ name: 'type:idea' }, { name: 'status:new' }], state: 'OPEN' }] });
  execFileSync('git', ['init', '-q', s.ws]);
  write(join(s.ws, 'ideas', 'x'), { 'verdict.md': goodVerdict });
  writeFileSync(join(s.ws, 'other.md'), 'someone else\'s work in progress');
  const r = s.run('stage.mjs', ['--record', 'x', '--stage', 'check', '--light', 'yellow', '--next', 'say: prove x', '--tokens', '600k']);
  assert.equal(r.status, 0, r.stderr);
  const i = s.gh().issues[0];
  assert.deepEqual(i.labels.map((l) => l.name).sort(), ['status:exploring', 'type:idea']);
  assert.match(i.body, /^light: yellow$/m);
  assert.match(i.body, /^next: say: prove x$/m);
  assert.match(i.body, /^<!-- card -->/);
  assert.match(readFileSync(join(s.ws, 'ideas', 'x', 'runs.md'), 'utf8'), /· check · done · yellow · 600k tokens/);
  const committed = execFileSync('git', ['-C', s.ws, 'show', '--name-only', '--format=%s', 'HEAD'], { encoding: 'utf8' });
  assert.match(committed, /^check\(x\): yellow/);
  assert.doesNotMatch(committed, /other\.md/);
  assert.match(committed, /ideas\/x\/README\.md/);
  const start = readFileSync(join(s.ws, 'ideas', 'x', 'README.md'), 'utf8');
  assert.match(start, /^# X\n/);
  assert.match(start, /- \*\*\[Where it stands\]\(verdict\.md\)\*\*: the verdict, in one screen/);
  assert.doesNotMatch(start, /case-for/, 'only files that exist are listed');
});

test('stage --mark: a shipped idea changes stage and next step and keeps its description (C13)', () => {
  const body = 'Count things with one tap.\n\nWhy: shopkeepers asked.\n\n<!-- studio\nslug: x\nrepo: tester/x\nnext: old\n-->';
  const s = sandbox({ issues: [{ repo: 'tester/ws', number: 3, title: 'X', body, labels: [{ name: 'type:idea' }, { name: 'status:building' }], state: 'OPEN' }] });
  const r = s.run('stage.mjs', ['--mark', 'x', '--status', 'shipped', '--next', 'say: how are users reacting to X?']);
  assert.equal(r.status, 0, r.stderr);
  const i = s.gh().issues[0];
  assert.deepEqual(i.labels.map((l) => l.name).sort(), ['status:shipped', 'type:idea']);
  assert.match(i.body, /Count things with one tap\.\n\nWhy: shopkeepers asked\./);
  assert.match(i.body, /^next: say: how are users reacting to X\?$/m);
  assert.match(i.body, /^repo: tester\/x$/m);
});

test('stage --record and card: a product set up before its check keeps the verdict in its own folder (C18)', () => {
  // Set up with no repo yet, knowledge in its own folder: the check writes <products>/<name>/product/verdict.md.
  const meta = 'x\n\n<!-- studio\nslug: meals\nlocal: meals\nknowledge: repo\n-->';
  const s = sandbox({ issues: [{ repo: 'tester/ws', number: 4, title: 'Meals', body: meta, labels: [{ name: 'type:idea' }, { name: 'status:building' }], state: 'OPEN' }] });
  const repo = gitRepo(join(s.products, 'meals'), { 'product/verdict.md': goodVerdict, 'src/app.js': 'x' });
  writeFileSync(join(repo, 'src', 'app.js'), 'work in progress');
  const r = s.run('stage.mjs', ['--record', 'meals', '--stage', 'check', '--light', 'yellow', '--next', 'say: prove meals']);
  assert.equal(r.status, 0, r.stderr + r.stdout);
  const i = s.gh().issues[0];
  assert.match(i.body, /^light: yellow$/m);
  assert.match(i.body, /\*\*Verdict:\*\* 🟡 Worth proving as a pack plan\./, 'the card finds the verdict');
  assert.doesNotMatch(i.body, /\[read it\]/, 'no GitHub link for a product only on this computer');
  assert.match(readFileSync(join(repo, 'product', 'runs.md'), 'utf8'), /· check · done · yellow/);
  const committed = execFileSync('git', ['-C', repo, 'show', '--name-only', '--format=%s', 'HEAD'], { encoding: 'utf8' });
  assert.match(committed, /^check\(meals\): yellow/);
  assert.match(committed, /product\/runs\.md/);
  assert.doesNotMatch(committed, /src\/app\.js/, 'only the notes are committed');
  // On GitHub, with knowledge in the repo: the card links to the repo's own file.
  const st = s.gh(); st.issues[0].body = 'x\n\n<!-- studio\nslug: meals\nrepo: tester/meals\n-->'; writeFileSync(s.env.FAKEGH_STATE, JSON.stringify(st));
  assert.match(s.run('card.mjs', ['meals', '--dry-run']).stdout, /\[read it\]\(https:\/\/github\.com\/tester\/meals\/blob\/main\/product\/verdict\.md\)/);
});

test('workspace init in an isolated run leaves this computer\'s settings alone', () => {
  const s = sandbox();
  const state = join(s.root, 'state');
  const dir = join(s.root, 'fresh-ws');
  const r = spawnSync('node', [script('workspace.mjs'), 'init', '--repo', 'tester/fresh-ws', '--dir', dir, '--products', join(s.root, 'products')],
    { env: { ...s.env, STUDIO_DIR: '', FOUNDER_STATE_DIR: state, FOUNDER_TRIAL_DIR: join(s.root, 'trial') }, encoding: 'utf8' });
  assert.match(r.stdout, /STUDIO_DIR left unchanged \(isolated run\)/, r.stdout + r.stderr);
  assert.equal(JSON.parse(readFileSync(join(state, 'state.json'), 'utf8')).workspace, dir);
});

test('secret check: does nothing for other commands or outside product repos, and stops a commit with a key in it', async () => {
  const { gitRepo } = await import('./helpers.mjs');
  const s = sandbox();
  const hook = (cwd, command) => spawnSync('node', [script('secret-check.mjs')], { env: s.env, encoding: 'utf8', input: JSON.stringify({ cwd, tool_input: { command } }) });
  assert.equal(hook(s.root, 'ls -la').status, 0, 'not a git command');
  const plain = gitRepo(join(s.root, 'plain'), { 'a.txt': 'hi\n' });
  assert.equal(hook(plain, 'git commit -m x').status, 0, 'not a product repo');
  const app = gitRepo(join(s.root, 'app'), { 'product/services.json': '{}', 'README.md': '# app\n' });
  assert.equal(hook(app, 'git commit -m x').status, 0, 'nothing staged');
  if (spawnSync('gitleaks', ['version'], { shell: process.platform === 'win32' }).status !== 0) return; // CI without gitleaks
  writeFileSync(join(app, 'config.js'), `export const key = "${'sk_live_' + '51H8xQ2eZvKYlo2C9aP3bW7dR4kL6mN8pQ1sT3uV5wX7yZ9'}";\n`);
  execFileSync('git', ['-C', app, 'add', 'config.js']);
  const r = hook(app, 'git commit -m "add config"');
  assert.equal(r.status, 2, r.stderr);
  assert.match(r.stderr, /secrets/);
  assert.equal(hook(s.root, `git -C "${app}" status`).status, 0, 'status is not a commit');
});

test('secret check: a product in a folder with a space is scanned too; a push whose scan fails to run is stopped (C4)', async () => {
  const { fakeGitleaks, gitRepo } = await import('./helpers.mjs');
  const s = sandbox(); fakeGitleaks(s);
  const hook = (cwd, command) => spawnSync('node', [script('secret-check.mjs')], { env: s.env, encoding: 'utf8', input: JSON.stringify({ cwd, tool_input: { command } }) });
  const app = gitRepo(join(s.root, 'Product Catalog', 'app'), { 'product/services.json': '{}' });
  writeFileSync(join(app, 'pay.js'), 'const key = "sk_live_TESTKEY";\n');
  execFileSync('git', ['-C', app, 'add', 'pay.js']);
  const r = hook(app, 'git commit -m "pay"');
  assert.equal(r.status, 2, r.stderr);
  assert.match(r.stderr, /secrets/);
  fakeGitleaks(s, { broken: true });
  const p = hook(app, 'git push');
  assert.equal(p.status, 2, 'never push unscanned');
  assert.match(p.stderr, /couldn't run/);
});

test('inventory: lists code, tests, documents and deploy files, and marks the stages', () => {
  const s = sandbox();
  const app = join(s.root, 'app');
  write(app, {
    'package.json': JSON.stringify({ name: 'app', homepage: 'https://app-demo.vercel.app' }),
    'src/index.js': '// TODO: sign-in\nexport const x = 1;\n', 'test/index.test.js': 'test', 'README.md': '# App\n',
    'notes/plan.md': '# Plan\n', 'vercel.json': '{}',
  });
  write(join(s.ws, 'ideas', 'app'), { '00-intake/brief.md': 'confirmed: 2026-11-01\n# App', 'verdict.md': '---\nstage: checked\nlight: yellow\n---\n' });
  const r = json(s.run('inventory.mjs', ['--dir', app, '--idea', 'app']));
  const src = r.sources[0];
  assert.deepEqual([src.code, src.tests, src.documents, src.todos], [1, 1, 1, 1]);
  assert.deepEqual(src.deploy, ['vercel.json']);
  assert.equal(r.found.live, 'https://app-demo.vercel.app');
  assert.deepEqual(r.stages, { capture: 'done', check: 'done', prove: 'missing', build: 'partial', verify: 'partial', live: 'done' });
  assert.equal(r.next, 'prove');
});

test('pipeline: imports any CSV, drops duplicates and disqualified leads, scores, follows up on rhythm, caps new sends', () => {
  const s = sandbox();
  const file = join(s.root, 'media', 'Sales', 'pipeline.csv');
  const rubric = join(s.root, 'rubric.md');
  writeFileSync(rubric, '# ICP rubric\n\n```json\n{ "signals": [{ "match": ["night shift", "nurse"], "points": 3, "why": "works nights" }, { "match": "/meal ?prep/", "points": 3, "why": "already preps meals" }],\n  "disqualify": [{ "match": "agency", "why": "a staffing agency, not a nurse" }], "tiers": { "hot": 6, "warm": 3 }, "cadence": [3, 8], "dailyCap": 2 }\n```\n');
  const leads = join(s.root, 'leads.csv');
  writeFileSync(leads, 'Full name,Organisation,Email,Profile URL,Notes\n"Maya, RN",City Hospital,MAYA@x.test,,"ICU nurse, night shift, does meal prep"\nMaya again,City Hospital,maya@x.test,,dup\nBen,Shift Staffing Agency,ben@x.test,,nurse agency\nAna,Clinic,ana@x.test,,night shift nurse\nTom,Gym,tom@x.test,,lifts\n');
  const run = (...a) => json(s.run('pipeline.mjs', [...a, '--file', file, '--rubric', rubric]));
  const imp = run('import', leads);
  assert.deepEqual([imp.added, imp.duplicates, imp.disqualified, imp.hot, imp.warm, imp.cold], [3, 1, 1, 1, 1, 1]);
  assert.equal(run('import', leads).added, 0, 'importing again adds nothing');
  const due = run('due', '--date', '2026-12-01');
  assert.deepEqual(due.newToday.map((l) => l.name), ['Maya, RN', 'Ana'], 'hot first, capped at 2 a day');
  const m = run('move', '1', 'contacted', '--date', '2026-12-01');
  assert.equal(m.next_date, '2026-12-04');
  assert.equal(run('due', '--date', '2026-12-04').followUps[0].id, '1');
  assert.equal(run('move', '1', 'contacted', '--date', '2026-12-04').next_date, '2026-12-09');
  assert.equal(run('move', '1', 'contacted', '--date', '2026-12-09').next_date, null, 'no more follow-ups after the last one');
  run('move', '1', 'replied', '--note', 'wants a demo', '--next', '2026-12-12', '--date', '2026-12-10');
  const st = run('stats', '--date', '2026-12-10');
  assert.equal(st.byStage.replied, 1);
  assert.equal(st.replyRate, 1);
  assert.ok(!JSON.stringify(st).includes('Maya'), 'stats carry no names');
});

test('env test: counts a monorepo run (turbo + vitest), one summary per package, not "Test Files"', () => {
  const s = sandbox();
  const code = join(s.root, 'mono');
  const lines = ['web:test:  Test Files  12 passed (12)', 'web:test:       Tests  231 passed (231)', 'shared:test:       Tests  9 passed (9)', ' Tasks:    2 successful, 2 total'];
  write(code, { 'package.json': JSON.stringify({ scripts: { test: 'node print.js' } }), 'print.js': `console.log(${JSON.stringify(lines.join('\n'))});\n` });
  const r = json(s.run('env.mjs', ['test', '--dir', code]));
  assert.equal(r.passed, 240);
  assert.equal(r.failed, 0);
});

test('env text: finds UTF-8 garbled by the old Windows encoding, and passes clean files', async () => {
  const { gitRepo } = await import('./helpers.mjs');
  const s = sandbox();
  const app = gitRepo(join(s.root, 'garbled'), { 'page.tsx': 'const a = "Early 07:00\u201315:00";\nconst b = "caf\u00e9";\n' });
  assert.equal(s.run('env.mjs', ['text', '--dir', app]).status, 0, 'real dashes and accents are fine');
  writeFileSync(join(app, 'page.tsx'), 'const a = "Early 07:00\u00e2\u20ac\u201c15:00";\n');
  const r = s.run('env.mjs', ['text', '--dir', app]);
  assert.equal(r.status, 1);
  assert.match(json(r).garbled[0], /page\.tsx:1/);
});

test('setup-product --stack custom: studio files only, no web template, the architecture becomes ADR 0001', () => {
  const s = sandbox();
  const arch = join(s.ws, 'ideas', 'live-scores', '04-product');
  mkdirSync(arch, { recursive: true });
  writeFileSync(join(arch, 'architecture.md'), '---\ntopic: architecture\nstack: custom\n---\n# How Live Scores is built\nA WebSocket service in Go and Postgres.\n');
  const env = { ...s.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' };
  const r = spawnSync('node', [script('setup-product.mjs'), '--slug', 'live-scores', '--name', 'Live Scores', '--local', '--out', s.products], { env, encoding: 'utf8', cwd: s.root });
  assert.equal(r.status, 0, r.stderr + r.stdout);
  const repo = join(s.products, 'live-scores');
  for (const gone of ['apps', 'packages', 'supabase', 'package.json', '.github/workflows/ci.yml']) assert.ok(!existsSync(join(repo, gone)), `${gone} should be left out`);
  for (const kept of ['CLAUDE.md', 'docs/engineering.md', '.github/workflows/gitleaks.yml', 'product/STATE.md']) assert.ok(existsSync(join(repo, kept)), `${kept} should be there`);
  assert.deepEqual(JSON.parse(readFileSync(join(repo, 'product', 'services.json'), 'utf8')).commands, {});
  assert.match(readFileSync(join(repo, 'docs', 'adr', '0001-architecture.md'), 'utf8'), /WebSocket service in Go/);
  assert.match(r.stdout, /custom stack/);
  // Impeccable (design) comes with the product, switched on for this product only: never a global install.
  const settings = JSON.parse(readFileSync(join(repo, '.claude', 'settings.json'), 'utf8'));
  assert.equal(settings.enabledPlugins?.['impeccable@impeccable'], true);
  assert.equal(settings.extraKnownMarketplaces?.impeccable?.source?.repo, 'pbakaus/impeccable');
  const calls = readFileSync(join(s.root, 'claude.log'), 'utf8');
  assert.doesNotMatch(calls, /plugin (install|marketplace add)(?![^\n]*--scope project)/, 'nothing installed for the whole computer');
  assert.match(execFileSync('git', ['-C', repo, 'ls-files', '.claude/settings.json'], { encoding: 'utf8' }), /settings\.json/, 'committed, so every copy of the product has it');
});

test('verify.mjs: runs the product commands in one call, reports failures with a short tail, keeps full logs', async () => {
  const { gitRepo } = await import('./helpers.mjs');
  const s = sandbox();
  const repo = gitRepo(join(s.root, 'shop'), {
    'product/services.json': JSON.stringify({ commands: { check: 'node -e "console.log(1)"', typecheck: 'node -e "console.error(String.fromCharCode(84,83,50,51,48,52)); process.exit(2)"' } }),
    'README.md': 'plain text',
  });
  const r = s.run('verify.mjs', ['--dir', repo, '--skip', 'test,gitleaks,semgrep']);
  const out = json(r);
  assert.equal(r.status, 1);
  assert.deepEqual(out.failed, ['typecheck']);
  assert.equal(out.steps.find((x) => x.name === 'check').ok, true);
  assert.match(out.steps.find((x) => x.name === 'typecheck').tail.join(' '), /TS2304/);
  assert.equal(out.steps.find((x) => x.name === 'text').garbled, 0);
  assert.ok(out.notRun.some((n) => n.startsWith('build')), 'a missing command is named, not failed');
  assert.ok(existsSync(join(repo, out.folder, 'typecheck.log')));
});

test('template supply chain: actions pinned to commits, a Dependabot cooldown, pnpm refuses brand-new packages', () => {
  const t = (f) => readFileSync(join(plugin, 'templates', 'product', f), 'utf8');
  for (const f of ['ci.yml', 'gitleaks.yml', 'backup.yml']) {
    for (const [, ref] of t(`.github/workflows/${f}`).matchAll(/uses:\s*\S+@(\S+)/g)) assert.match(ref, /^[0-9a-f]{40}$/, `${f}: ${ref} is a tag, not a commit`);
  }
  // gitleaks-action fails on a first push (it asks for the commit before the first one): seen on GitHub, 2026-12-20 (F1).
  const scan = t('.github/workflows/gitleaks.yml');
  assert.doesNotMatch(scan, /uses:\s*gitleaks/);
  assert.match(scan, /gitleaks@sha256:[0-9a-f]{64}/, 'the scanner is pinned too');
  // The step's own choice of commits, run for real: everything on a first push, only the new ones after it (an alias runs in git's own sh).
  const dir = mkdtempSync(join(tmpdir(), 'scan-')); const git = (...a) => execFileSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { cwd: dir, encoding: 'utf8' }).trim();
  git('init', '-q'); git('commit', '-q', '--allow-empty', '-m', 'one'); git('commit', '-q', '--allow-empty', '-m', 'two');
  const pick = scan.match(/^\s*(if git cat-file.*)$/m)[1];
  const range = (BASE) => execFileSync('git', ['-c', `alias.pick=!${pick}; echo "$range"; :`, 'pick'], { cwd: dir, encoding: 'utf8', env: { ...process.env, BASE } }).trim();
  assert.equal(range('0'.repeat(40)), 'HEAD');
  assert.equal(range(''), 'HEAD');
  const base = git('rev-parse', 'HEAD~1'); assert.equal(range(base), `${base}..HEAD`);
  assert.equal((t('.github/dependabot.yml').match(/cooldown:\s*\n\s+default-days: 7/g) ?? []).length, 2);
  const ws = t('pnpm-workspace.yaml');
  // The trust check covers recent releases only: on every release it stopped a fresh setup (R1) at a two-year-old package.
  for (const line of ['minimumReleaseAge: 10080', 'trustPolicy: no-downgrade', 'trustPolicyIgnoreAfter: 40320', 'blockExoticSubdeps: true']) assert.ok(ws.includes(line), line);
});
