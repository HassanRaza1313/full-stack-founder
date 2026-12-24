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

test('Validate → Define: the plan sample is one the plan check accepts', () => {
  const s = sandbox();
  const dir = join(s.root, 'idea'); mkdirSync(dir); writeFileSync(join(dir, 'plan.md'), sample('plan.md'));
  assert.deepEqual(json(go(s, dir, 'done.mjs', 'plan', '--dir', dir)).missing, []);
});

test('Define → Build: the design sample has every part the design check asks of DESIGN.md', () => {
  const p = product(sample('spec.md'), { 'DESIGN.md': sample('DESIGN.md') });
  const r = json(spawnSync('node', [script('done.mjs'), 'design', '--dir', p.dir], { encoding: 'utf8' }));
  assert.doesNotMatch(says(r), /DESIGN\.md/);
});
