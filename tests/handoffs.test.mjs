// The handoffs between stages (references/stages.md): what one stage writes, the next one can use. Each sample in
// fixtures/handoffs is a finished file; the stage that writes it accepts it, and the stage that reads it starts from it.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { gitRepo, json, sandbox, script, testsDir } from './helpers.mjs';

const sample = (f) => readFileSync(join(testsDir, 'fixtures', 'handoffs', f), 'utf8').replace(/\r\n/g, '\n');
const go = (s, cwd, name, ...a) => spawnSync('node', [script(name), ...a], { encoding: 'utf8', cwd, env: { ...s.env, FOUNDER_CLAUDE: 'node -e 0' } });
const SPEC = 'product/features/shopping-list/spec.md';
function product(spec, extra = {}) {
  const s = sandbox();
  const dir = gitRepo(join(s.root, 'shift-meals'), { 'package.json': '{"name":"shift-meals"}', '.gitignore': '.artifacts/\n', 'product/services.json': '{"commands":{}}', [SPEC]: spec, 'docs/threat-model.md': '# Threat model\n', ...extra });
  return { dir, done: () => json(go(s, dir, 'done.mjs', 'spec', '--dir', dir, '--spec', SPEC)), build: () => json(go(s, dir, 'build.mjs', 'next', '--dir', dir, '--no-push', '--spec', SPEC)) };
}
const says = (r) => r.missing.map((m) => m.what).join('\n');

test('Define → Build: a finished spec passes the spec check, and the build starts from it', () => {
  const p = product(sample('spec.md'));
  assert.deepEqual(p.done().missing, []);
  assert.equal(p.build().step, 'skeleton');
});

test('Define → Build: a spec whose stories Build can\'t read is caught when it\'s written, and stops the build instead of passing with nothing checked', () => {
  for (const [why, spec] of [
    ['another heading', sample('spec.md').replace('## User stories', '## What people can do')],
    ['bullets, not numbers', sample('spec.md').replace(/^\d\. /gm, '- ')],
  ]) {
    const p = product(spec);
    assert.match(says(p.done()), /User stories/, why);
    const r = p.build();
    assert.equal(r.step, 'needs-you', why);
    assert.match(r.say, /user stories/i, why);
    // Fixed the way it says: the same build carries on.
    writeFileSync(join(p.dir, SPEC), sample('spec.md'));
    spawnSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-qam', 'fix'], { cwd: p.dir });
    assert.equal(p.build().step, 'skeleton', why);
  }
});

test('Define → Build: not approved yet, no threat model, or the same story number twice: the spec isn\'t finished', () => {
  assert.match(says(product(sample('spec.md').replace('status: approved', 'status: draft')).done()), /approved/);
  assert.match(says(product(sample('spec.md').replace('2. **Kept', '1. **Kept')).done()), /number of its own/);
  const p = product(sample('spec.md'), { 'docs/threat-model.md': '' });
  assert.match(says(p.done()), /threat model/);
  writeFileSync(join(p.dir, SPEC), sample('spec.md').replace('status: approved', 'status: approved\npath: short'));
  assert.doesNotMatch(says(p.done()), /threat model/, 'a small change has none');
});

test('Define → setup: the parts chosen are the parts used, also with a note after them; a part that doesn\'t exist is never read as "all of them"', () => {
  const s = sandbox();
  const idea = (body) => { const f = join(s.ws, 'ideas', 'shift-meals', '04-product'); mkdirSync(f, { recursive: true }); writeFileSync(join(f, 'architecture.md'), body); return join(s.ws, 'ideas', 'shift-meals'); };
  const done = (body) => json(go(s, s.root, 'done.mjs', 'architecture', '--dir', idea(body)));
  assert.deepEqual(done(sample('architecture.md')).missing, []);
  assert.deepEqual(done(sample('architecture.md').replace('parts: db, auth', 'parts: db, auth   # sign-in from day one')).missing, []);
  assert.match(says(done(sample('architecture.md').replace('parts: db, auth\n', ''))), /parts/);
  assert.match(says(done(sample('architecture.md').replace('stack: template', 'stack: custom'))), /Scaffold/);
  const wrong = sample('architecture.md').replace('parts: db, auth', 'parts: db, chat   # talk to a cook');
  assert.match(says(done(wrong)), /chat/);
  const r = go(s, s.root, 'setup-product.mjs', '--slug', 'shift-meals', '--name', 'Shift Meals', '--local', '--out', s.products);
  assert.match(r.stderr + r.stdout, /Unknown part "chat"/);
});

// From here on: what the founder is told at the next step, after the step before it left its file.
const save = (dir, msg = 'x') => { spawnSync('git', ['add', '-A'], { cwd: dir }); spawnSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-qm', msg], { cwd: dir }); };
const put = (dir, f, body) => { mkdirSync(join(dir, f, '..'), { recursive: true }); writeFileSync(join(dir, f), body); };
const checked = (s, { security, audit = 'scope: full\n\nNothing serious.\n' }) => gitRepo(join(s.products, 'shift-meals'), {
  '.gitignore': '.artifacts/\n', 'package.json': '{"name":"shift-meals"}', 'app.mjs': 'export const a = 1;\n', 'CHANGELOG.md': '# Changelog\n',
  'product/services.json': '{"commands":{"check":"node -e 0"}}', 'product/audits/security-2026-12-20.md': audit, 'product/audits/qa-2026-12-20.md': '# QA\n',
  'product/STATE.md': `stage: building\ngate: none\nnext: say: release it\n\n## Departments\n\n- **Security:** ${security}\n` });

test('Discover → Validate: a founder who said "yes, that\'s right" isn\'t asked about the idea again, however the date was written', () => {
  const s = sandbox();
  const idea = join(s.ws, 'ideas', 'shift-meals');
  const where = () => json(go(s, s.root, 'inventory.mjs', '--idea', 'shift-meals'));
  for (const line of ['confirmed: 2026-12-01', '**Confirmed:** 2026-12-01', '- **confirmed**: 2026-12-01']) {
    put(idea, '00-intake/brief.md', `# Shift Meals: your idea, as it stands\n${line}\n**What it is:** a meal planner for night nurses.\n`);
    assert.equal(where().next, 'check', line);
  }
  put(idea, '00-intake/brief.md', '# Shift Meals: your idea, as it stands\n**What it is:** not confirmed: they want to change it.\n');
  assert.equal(where().next, 'capture', 'still a draft');
});

test('Validate → Define: a verdict that would leave a proven idea showing as unproven is caught before it\'s recorded', () => {
  const s = sandbox();
  const idea = join(s.ws, 'ideas', 'shift-meals');
  const verdict = (header) => `---\ntopic: verdict\n${header}light: green\ncall: Build it.\n---\n# Shift Meals\n\n**The call:** Build it.\n\n**What's promising**\n- Nurses want it.\n\n**What's risky**\n- Few of them know it.\n\n**Next:** build it.\n`;
  const lint = () => json(go(s, s.root, 'stage.mjs', '--lint', join(idea, 'verdict.md'))).problems;
  put(idea, 'verdict.md', verdict(''));
  assert.match(lint().join('\n'), /stage/);
  put(idea, 'verdict.md', verdict('stage: proven\ndate: 2026-12-03\n'));
  assert.match(lint().join('\n'), /score/, 'a proven idea carries its score');
  put(idea, 'verdict.md', verdict('stage: proven   # after the interviews\nscore: 7/10\ndate: 2026-12-03\n'));
  assert.deepEqual(lint(), []);
  assert.equal(json(go(s, s.root, 'inventory.mjs', '--idea', 'shift-meals')).stages.prove, 'done');
});

test('Build → Verify: a typo in the product\'s settings file stops the check and says so; a failing app never comes out as passing', () => {
  const s = sandbox();
  const dir = checked(s, { security: '2026-12-20: P1 0' });
  put(dir, 'product/services.json', '{"commands":{"check":"node -e process.exit(3)",}}');
  const r = go(s, dir, 'verify.mjs', '--dir', dir, '--only', 'check');
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /services\.json/);
  put(dir, 'product/services.json', '{"commands":{"check":"node -e process.exit(3)"}}');
  assert.deepEqual(json(go(s, dir, 'verify.mjs', '--dir', dir, '--only', 'check')).failed, ['check'], 'fixed, it finds the real problem');
});

test('Verify → Launch: with a serious problem still open, "put it online" and "release it" say so first; once it\'s fixed, they go on', () => {
  const s = sandbox();
  const dir = checked(s, { security: '2026-12-20: P1 1 · P2 3 · ZAP not run (no Docker)', audit: 'scope: full\n\n- [P1] anyone can read every rota\n' });
  const ask = (step) => json(go(s, dir, 'checkpoint.mjs', step, '--dir', dir));
  for (const step of ['deploy', 'release']) {
    assert.equal(ask(step).recommend, 'fix', step);
    assert.match(ask(step).why, /1 serious problem/, step);
  }
  // Fixed the way the check's card says: the count is updated.
  assert.equal(go(s, dir, 'state.mjs', 'set', 'security=2026-12-21: P1 0 · P2 3 · ZAP not run (no Docker)', '--dir', dir).status, 0);
  assert.equal(ask('deploy').recommend, 'none');
  assert.equal(ask('release').recommend, 'quick');
});

test('Verify → Launch: after a full check, a release isn\'t told the product was never checked because its scope was in bold', () => {
  const s = sandbox();
  const dir = checked(s, { security: '2026-12-20: P1 0', audit: '# Security check\n\n**Scope:** full\n' });
  assert.equal(json(go(s, dir, 'checkpoint.mjs', 'release', '--dir', dir)).recommend, 'quick');
});

test('Launch: a version is ready to tag only when its fresh check passed, on the code being released', () => {
  const s = sandbox();
  const dir = checked(s, { security: '2026-12-20: P1 0' });
  const ready = () => json(go(s, dir, 'done.mjs', 'release', '--dir', dir, '--version', '0.2.0'));
  assert.match(says(ready()), /fresh check/);
  put(dir, 'product/audits/release-0.2.0.md', '# Release 0.2.0\n\n**ISSUES**\n\n- the list no longer saves\n'); save(dir);
  assert.match(says(ready()), /passed/);
  put(dir, 'product/audits/release-0.2.0.md', '# Release 0.2.0\n\n**Overall: PASS.** What made the earlier check ISSUES is fixed.\n\n- the list saves\n'); save(dir);
  put(dir, 'CHANGELOG.md', '# Changelog\n\n## 0.2.0\n'); save(dir);
  assert.deepEqual(ready().missing, [], 'the changelog may change after the check');
  put(dir, 'app.mjs', 'export const a = 2;\n'); save(dir, 'one more thing');
  assert.match(says(ready()), /changed after/);
});

test('Grow: adding a post to a damaged library stops and says so; the posts already in it are still there', () => {
  const s = sandbox();
  const dir = checked(s, { security: '2026-12-20: P1 0' });
  const lib = 'product/marketing/library.json';
  const old = '[{"id":"2026-12-01-001","channel":"x","title":"Launch post","copy":"post.md","status":"posted","url":"https://example.com/1"},]';
  put(dir, lib, old); put(dir, 'post.md', 'We are live.\n');
  const add = () => go(s, dir, 'content.mjs', 'add', '--channel', 'x', '--title', 'New post', '--copy', join(dir, 'post.md'), '--dir', dir);
  const r = add();
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /library\.json/);
  assert.equal(readFileSync(join(dir, lib), 'utf8'), old);
  put(dir, lib, old.replace(',]', ']'));
  assert.equal(add().status, 0);
  assert.deepEqual(json(go(s, dir, 'content.mjs', 'list', '--dir', dir)).items?.map((i) => i.title) ?? JSON.parse(readFileSync(join(dir, lib), 'utf8')).map((i) => i.title), ['Launch post', 'New post']);
});
