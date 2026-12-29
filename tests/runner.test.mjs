// The build runner (build.mjs) on a tiny product whose tests are plain Node: the agents are stood in for by commits
// between `next` calls. It must check every step itself: red tests first, green after, tests left alone, a review,
// fixes, a re-review, and stories traced to tests.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { plugin, script } from './helpers.mjs';

function product(group = '1') {
  const dir = mkdtempSync(join(tmpdir(), 'runner-'));
  const put = (f, body) => { mkdirSync(dirname(join(dir, f)), { recursive: true }); writeFileSync(join(dir, f), body); };
  put('product/services.json', JSON.stringify({ commands: { testFiles: 'node --test {files}', test: 'node --test', check: 'node -e 0', typecheck: 'node -e 0' } }));
  put('spec.md', '# Spec\n\n## User stories\n\n1. **Add.** Adds.\n2. **Double.** Doubles.\n\n## Out of scope\n');
  put('.gitignore', '.artifacts/\n');
  const git = (...a) => execFileSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { cwd: dir, encoding: 'utf8' });
  git('init', '-q', '-b', 'main'); git('add', '-A'); git('commit', '-q', '-m', 'init');
  const commit = (files, msg) => { for (const [f, body] of Object.entries(files)) put(f, body); git('add', '-A'); git('commit', '-q', '-m', msg); };
  const { NODE_TEST_CONTEXT: _nested, ...rest } = process.env; // else the product's own node --test reports to this runner
  const env = { ...rest, FOUNDER_GROUP_MAX: group, FOUNDER_STATE_DIR: join(dir, '.artifacts', 'state'), FOUNDER_CLAUDE: 'node -e 0' }; // most tests here are about tickets in their own copies: no grouping
  const next = (...a) => { const r = spawnSync('node', [script('build.mjs'), 'next', '--dir', dir, '--no-push', ...a], { encoding: 'utf8', env }); try { return JSON.parse(r.stdout); } catch { throw new Error(r.stdout + r.stderr); } };
  const ledger = () => JSON.parse(readFileSync(join(dir, '.artifacts', 'build', 'run.json'), 'utf8'));
  return { dir, put, git, commit, next, ledger, env };
}
const packet = (id, extra) => `agent: builder\nfiles: src/${id}.mjs\ntests: tests/${id}.test.mjs\ne2e: none\nstories: ${extra}\n\n# Packet ${id}\n`;
const skeletonFiles = {
  '.artifacts/build/context.md': 'x', '.artifacts/build/plan-review.md': 'x', '.artifacts/build/flows.md': 'x',
  '.artifacts/build/tickets/a.md': packet('a', '1'), '.artifacts/build/tickets/b.md': packet('b', '2'),
  'src/a.mjs': 'export const add = () => { throw new Error("todo"); };\n',
  'src/b.mjs': 'export const double = () => { throw new Error("todo"); };\n',
  'tests/a.test.mjs': 'import { test } from "node:test"; import assert from "node:assert"; import { add } from "../src/a.mjs";\ntest("[S1] adds", () => assert.equal(add(2, 3), 5));\n',
  'tests/b.test.mjs': 'import { test } from "node:test"; import assert from "node:assert"; import { double } from "../src/b.mjs";\ntest("[S2] doubles", () => assert.equal(double(4), 8));\n',
};

test('the runner: red first, tickets at once in their own copies, review, fixes, re-review, done', () => {
  const p = product();
  let r = p.next('--spec', 'spec.md');
  assert.equal(r.step, 'skeleton');
  assert.match(p.git('branch', '--show-current'), /^build\//);

  // A skeleton whose test already passes proves nothing: sent back.
  p.commit({ ...skeletonFiles, 'src/b.mjs': 'export const double = (n) => n * 2;\n' }, 'skeleton');
  r = p.next();
  assert.equal(r.step, 'skeleton');
  assert.match(r.run[0].task, /already pass before the ticket/);
  p.commit({ 'src/b.mjs': skeletonFiles['src/b.mjs'] }, 'skeleton: b red');
  // A folder left from an earlier build where a copy goes is cleared, not used as a copy.
  const stale = join(dirname(p.dir), `.${p.dir.split(/[\\/]/).pop()}-tickets`, 'a');
  mkdirSync(stale, { recursive: true }); writeFileSync(join(stale, 'left-over.txt'), 'x');
  r = p.next();
  assert.ok(existsSync(join(stale, '.git')) && !existsSync(join(stale, 'left-over.txt')), 'a real copy replaced the left-over folder');
  assert.equal(r.step, 'tickets', JSON.stringify(r));
  assert.equal(r.parallel, true, 'two packets with no shared files run at once');
  const items = p.ledger().pending.items;
  assert.equal(items.length, 2);

  // Ticket a passes; ticket b "fixes" its test instead of the code: rejected, and its copy kept for the retry.
  const inCopy = (it, files, msg) => {
    for (const [f, body] of Object.entries(files)) writeFileSync(join(it.w.folder, f), body);
    execFileSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-qam', msg], { cwd: it.w.folder });
  };
  inCopy(items[0], { 'src/a.mjs': 'export const add = (a, b) => a + b;\n' }, 'a');
  inCopy(items[1], { 'tests/b.test.mjs': 'import { test } from "node:test";\ntest("[S2] doubles", () => {});\n' }, 'b cheats');
  // The agent's own check is the runner's: a passes it in its copy, b's edited test fails it.
  const prove = (it) => spawnSync('node', [script('build.mjs'), 'prove', it.id, '--dir', it.w.folder, '--since', it.from], { encoding: 'utf8', env: p.env });
  const proved = prove(items[0]);
  assert.equal(proved.status, 0, proved.stdout + proved.stderr);
  assert.match(prove(items[1]).stdout, /changed tests the skeleton wrote/);
  r = p.next();
  assert.equal(r.step, 'tickets');
  const L = p.ledger();
  assert.equal(L.tickets.a.status, 'green');
  assert.equal(L.tickets.b.status, 'open');
  assert.match(L.tickets.b.feedback, /changed tests the skeleton wrote/);
  assert.ok(existsSync(join(p.dir, 'src', 'a.mjs')) && /a \+ b/.test(readFileSync(join(p.dir, 'src', 'a.mjs'), 'utf8')), 'a was merged in');
  assert.match(r.run[0].task, /Fix this/);

  // b, done properly in its copy (the cheat undone).
  const b = p.ledger().pending.items[0];
  inCopy(b, { 'tests/b.test.mjs': skeletonFiles['tests/b.test.mjs'], 'src/b.mjs': 'export const double = (n) => n * 2;\n' }, 'b');
  r = p.next();
  assert.equal(r.step, 'review', JSON.stringify(r));
  assert.match(r.run[0].task, /test pass/);
  assert.match(readFileSync(join(p.dir, '.artifacts', 'build', 'review-input.md'), 'utf8'), /src\/a\.mjs[\s\S]*a \+ b/, 'the reviewer gets the diff');
  assert.equal(r.run.length, 1, 'no risky paths: one reviewer');
  assert.deepEqual([p.ledger().mutation.mutants, p.ledger().mutation.killed], [1, 1], 'a + b → a - b is caught by the add test');
  assert.match(readFileSync(join(p.dir, 'src', 'a.mjs'), 'utf8'), /a \+ b/, 'the mutant was put back');

  // The review finds one P2; the fix comes in; the re-review is clean.
  p.put('.artifacts/build/review.md', 'tests: 2/2 unit\n- [P2] src/a.mjs: name the function better (agent: builder)\n- [P3] a nit\n');
  r = p.next();
  assert.equal(r.step, 'fixes');
  assert.match(r.run[0].task, /name the function better/);
  p.commit({ 'src/a.mjs': 'export const add = (left, right) => left + right;\n' }, 'fix');
  r = p.next();
  assert.equal(r.step, 're-review');
  assert.equal(r.run[0].agent, 'builder', 'fixes off the risky paths are re-reviewed on Sonnet');
  // The re-review reports the old finding as fixed, either way (T1 found reviewers write it with its tag): closed.
  p.put('.artifacts/build/review-2.md', 'tests: 2/2 unit\n- fixed: name the function better\n\nLast review\'s findings:\n- [P2] src/a.mjs naming: fixed. add() now says left and right.\n- [P3] a nit, unchanged\n');
  r = p.next();
  assert.equal(r.step, 'done', JSON.stringify(r));
  assert.equal(r.tests.test, '2/2');
  assert.match(readFileSync(join(p.dir, '.artifacts', 'build', 'report.md'), 'utf8'), /0 serious \(P1\), 1 to fix \(P2\), 2 notes \(P3\)/, 'a fixed finding counts once');
  assert.equal(r.ci, 'no GitHub remote');
});

test('the runner: an untagged story and a failing suite become fixes; a ticket that fails twice goes to the architect', () => {
  const p = product();
  p.next('--spec', 'spec.md');
  p.commit({ ...skeletonFiles, '.artifacts/build/tickets/b.md': packet('b', '2').replace('files: src/b.mjs', 'files: src/a.mjs') }, 'skeleton');
  let r = p.next();
  assert.equal(r.parallel, false, 'packets sharing a file go one at a time');
  // Builder fails twice on a: the third try is the architect's.
  for (let i = 0; i < 2; i++) { p.commit({ [`notes${i}.txt`]: 'x' }, `try ${i}`); r = p.next(); }
  assert.equal(r.run[0].agent, 'architect');
  assert.match(r.run[0].task, /^Packet: /);
  // A builder that says the ticket itself is wrong goes to the architect at once, not after a second try.
  const q = product();
  q.next('--spec', 'spec.md');
  q.commit({ ...skeletonFiles, '.artifacts/build/tickets/b.md': packet('b', '2').replace('files: src/b.mjs', 'files: src/a.mjs') }, 'skeleton');
  assert.match(q.next().run[0].task, /needs-architect-a\.md/);
  q.put('.artifacts/build/needs-architect-a.md', 'the test checks internals');
  const handed = q.next().run[0];
  assert.equal(handed.agent, 'architect');
  assert.match(handed.task, /the test checks internals/);
  p.commit({ 'src/a.mjs': 'export const add = (a, b) => a + b;\n' }, 'a');
  r = p.next();
  p.commit({ 'src/b.mjs': 'export const double = (n) => n * 2;\n', 'tests/a.test.mjs': skeletonFiles['tests/a.test.mjs'].replace('[S1] ', '') }, 'b, and an untagged test');
  r = p.next();
  // b's builder changed a's test: rejected.
  assert.equal(r.step, 'tickets');
  p.commit({ 'tests/a.test.mjs': skeletonFiles['tests/a.test.mjs'] }, 'undo');
  r = p.next();
  assert.equal(r.step, 'review');
  p.put('.artifacts/build/review.md', 'tests: ok\nNo findings.\n');
  p.commit({ 'tests/a.test.mjs': skeletonFiles['tests/a.test.mjs'].replace('[S1] ', '') }, 'drop the tag after review');
  r = p.next();
  assert.equal(r.step, 'fixes');
  assert.match(r.run[0].task, /user stories 1/);
  // The fixer commits nothing: no re-review of an empty diff, the fixes go out again with why.
  r = p.next();
  assert.equal(r.step, 'fixes');
  assert.match(r.run[0].task, /committed nothing/);
});

test('the runner: a core that builds the whole spec needs no packets, when every story has its test', () => {
  const p = product();
  p.next('--spec', 'spec.md');
  const core = { '.artifacts/build/context.md': 'x', '.artifacts/build/plan-review.md': 'x', '.artifacts/build/flows.md': 'x',
    'src/a.mjs': 'export const add = (a, b) => a + b;\n', 'tests/a.test.mjs': skeletonFiles['tests/a.test.mjs'] };
  p.commit(core, 'core, story 1 only');
  assert.match(p.next().run[0].task, /no packet or test proves: 2/);
  p.commit({ 'src/b.mjs': 'export const double = (n) => n * 2;\n', 'tests/b.test.mjs': skeletonFiles['tests/b.test.mjs'] }, 'core, story 2');
  assert.equal(p.next().step, 'review');
});

test('mutate.mjs: a weak test lets a deliberate bug survive; strings and comments are left alone', () => {
  const p = product();
  const base = p.git('rev-parse', 'HEAD').trim();
  p.commit({
    'src/a.mjs': '// a + b is the sum\nexport const add = (a, b) => a + b;\nexport const label = "a + b";\n',
    'tests/a.test.mjs': 'import { test } from "node:test"; import assert from "node:assert"; import { add } from "../src/a.mjs";\ntest("adds", () => assert.ok(add(2, 3)));\n',
  }, 'weak test');
  const r = spawnSync('node', [script('mutate.mjs'), '--dir', p.dir, '--since', base], { encoding: 'utf8', env: p.env });
  const o = JSON.parse(r.stdout);
  assert.equal(o.mutants, 1, r.stdout);
  assert.deepEqual(o.survivors.map((s) => [s.line, s.from, s.to]), [[2, '+', '-']]);
  assert.equal(p.git('status', '--porcelain'), '', 'the file is put back');
});

test('build.mjs run: starts each agent headless on its own model, logs what it cost, stops at needs-you', () => {
  const p = product();
  const log = `${p.dir}-claude.log`;
  const fake = `${p.dir}-claude.mjs`;
  // A stand-in for the claude CLI: it records how it was started and does nothing, so the skeleton fails twice.
  writeFileSync(fake, [
    "import { appendFileSync } from 'node:fs';",
    "if (process.argv.includes('--version')) process.exit(0);",
    `appendFileSync(${JSON.stringify(log)}, process.argv.slice(2).join(' ') + '\\n');`,
    "console.log(JSON.stringify({ result: 'PASS', total_cost_usd: 0.5, duration_ms: 60000, num_turns: 3 }));",
  ].join('\n'));
  const r = spawnSync('node', [script('build.mjs'), 'run', '--dir', p.dir, '--no-push', '--spec', 'spec.md'], { encoding: 'utf8', env: { ...p.env, FOUNDER_CLAUDE: `node "${fake}"` } });
  let o; try { o = JSON.parse(r.stdout); } catch { assert.fail(r.stdout + r.stderr); }
  assert.equal(o.step, 'needs-you', r.stdout);
  assert.deepEqual(o.spent, { opus: { agents: 2, minutes: 2 } }, 'time, never dollars: the chat repeats them (E1, C8)');
  const runs = readFileSync(log, 'utf8').trim().split('\n');
  assert.equal(runs.length, 2);
  assert.match(runs[0], /^-p --plugin-dir .*plugin --model opus --effort high --append-system-prompt-file .*architect\.prompt\.md/);
});

test('build.mjs run: an agent stopped by a usage limit runs again after the wait, not counted as a failed try', () => {
  const p = product();
  const log = `${p.dir}-claude.log`;
  const fake = `${p.dir}-claude.mjs`;
  writeFileSync(fake, [
    "import { appendFileSync, existsSync } from 'node:fs';",
    "if (process.argv.includes('--version')) process.exit(0);",
    `const first = !existsSync(${JSON.stringify(log)});`,
    `appendFileSync(${JSON.stringify(log)}, 'x\\n');`,
    "if (first) { console.log(JSON.stringify({ is_error: true, result: 'Claude usage limit reached. Your limit resets at 3pm.', num_turns: 0 })); process.exit(1); }",
    "console.log(JSON.stringify({ result: 'PASS', total_cost_usd: 0.5, duration_ms: 60000, num_turns: 3 }));",
  ].join('\n'));
  const r = spawnSync('node', [script('build.mjs'), 'run', '--dir', p.dir, '--no-push', '--spec', 'spec.md'], { encoding: 'utf8', env: { ...p.env, FOUNDER_CLAUDE: `node "${fake}"`, FOUNDER_LIMIT_WAIT_MS: '10' } });
  const o = JSON.parse(r.stdout);
  assert.equal(o.step, 'needs-you', r.stdout + r.stderr);
  assert.equal(readFileSync(log, 'utf8').trim().split('\n').length, 3, 'the limited call, its retry, and the second skeleton try');
  assert.equal(p.ledger().log.filter((e) => e.step === 'skeleton').length, 2, 'the limited call was not a try');
  assert.match(readFileSync(join(p.dir, '.artifacts', 'build', 'agents.jsonl'), 'utf8'), /"waiting":"usage limit"/);
});

test('learn.mjs: a kind of mistake seen twice becomes a proposed rule, once accepted it is not proposed again', () => {
  const p = product();
  p.put('.artifacts/build-2026-01-01/review.md', 'tests: 3/3\n- [P2] a.tsx: raw colour #ff0000 → use the token (agent: builder)\n');
  p.put('.artifacts/build/review.md', 'tests: 3/3\n- [P2] b.tsx: hard-coded colour in the button → token (agent: builder)\n- [P3] a nit\n');
  p.put('.artifacts/build/run.json', JSON.stringify({ tickets: { a: { feedback: 'changed tests the skeleton wrote (only the architect may): x' } } }));
  p.put('docs/engineering.md', '# Engineering\n');
  const learn = (...a) => JSON.parse(spawnSync('node', [script('learn.mjs'), '--dir', p.dir, ...a], { encoding: 'utf8' }).stdout);
  const r = learn();
  assert.deepEqual(r.proposals.map((x) => [x.kind, x.seen, x.builds]), [['raw-styles', 2, 2]], 'one ticket edit is not yet a pattern');
  assert.equal(learn('--accept', 'raw-styles').accepted, 'raw-styles');
  assert.match(readFileSync(join(p.dir, 'docs', 'engineering.md'), 'utf8'), /## Learned rules[\s\S]*\(raw-styles, /);
  assert.deepEqual(learn().proposals, []);
});

test('build.mjs: first-run notice, the architect\'s own skeleton check, split review, reviewer tests route fixes to Sonnet, the undo line', () => {
  const p = product();
  const cmd = (...a) => spawnSync('node', [script('build.mjs'), ...a, '--dir', p.dir], { encoding: 'utf8', env: { ...p.env, FOUNDER_SPLIT_LINES: '3' } });
  // Before the first build: the notice (time, commands run unasked, cost), once.
  // A design first leaves the context pack in .artifacts/build: that isn't a build (C6 skipped the notice after one).
  mkdirSync(join(p.dir, '.artifacts', 'build'), { recursive: true });
  writeFileSync(join(p.dir, '.artifacts', 'build', 'context.md'), '# context\n');
  const first = JSON.parse(cmd('first-run').stdout);
  assert.equal(first.first, true);
  assert.match(first.say, /without asking[\s\S]*large job[\s\S]*\*\*go\*\*/);
  assert.match(first.say, /20–40 minutes/);
  // A large app runs all its own tests at every check: 80 minutes for one feature, where 20–40 was said.
  const big = product(); big.commit({ 'src/big.ts': 'export {};\n'.repeat(10_500) }, 'a large app');
  const bigFirst = JSON.parse(spawnSync('node', [script('build.mjs'), 'first-run', '--dir', big.dir], { encoding: 'utf8', env: big.env }).stdout);
  assert.match(bigFirst.say, /an hour to an hour and a half, as this is a large app/);
  // Built before, on a fresh copy (.artifacts isn't in git): the committed STATE says so; no notice (C7).
  mkdirSync(join(p.dir, 'product'), { recursive: true });
  writeFileSync(join(p.dir, 'product', 'STATE.md'), 'stage: building\nengineering: tally built, 40 tests\n');
  const later = JSON.parse(cmd('first-run').stdout);
  assert.equal(later.first, false, 'STATE says it was built');
  assert.match(later.say, /30 minutes[\s\S]*usage limit stops it[\s\S]*\*\*resume\*\*/);
  writeFileSync(join(p.dir, 'product', 'STATE.md'), 'stage: specced\n');
  const next = (...a) => JSON.parse(cmd('next', '--no-push', ...a).stdout);
  next('--spec', 'spec.md');
  const cut = JSON.parse(cmd('first-run').stdout);
  assert.equal(cut.first, false, 'a build has started here');
  assert.match(cut.say, /^Carrying on where it stopped\. .*takes less\./, 'a stopped build says so, with its time (C15)');
  // The architect's own check is the runner's: NOT YET on a skeleton whose test already passes, PASS once it's red.
  p.commit({ ...skeletonFiles, 'src/b.mjs': 'export const double = (n) => n * 2;\n' }, 'skeleton');
  const early = cmd('check-skeleton');
  assert.equal(early.status, 1);
  assert.match(early.stdout, /already pass before the ticket/);
  p.commit({ 'src/b.mjs': skeletonFiles['src/b.mjs'] }, 'b red');
  assert.equal(cmd('check-skeleton').status, 0);
  let r = next();
  assert.equal(r.step, 'tickets');
  const [a, b] = p.ledger().pending.items;
  const inCopy = (it, files) => {
    for (const [f, body] of Object.entries(files)) writeFileSync(join(it.w.folder, f), body);
    execFileSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-qam', it.id], { cwd: it.w.folder });
  };
  inCopy(a, { 'src/a.mjs': 'export const add = (a, b) => a + b;\n' });
  inCopy(b, { 'src/b.mjs': 'export const double = (n) => n * 2;\n' });
  // Past the split size (3 lines here), each ticket's files get a Sonnet slice reviewer beside the Opus one.
  r = next();
  assert.equal(r.step, 'review');
  assert.deepEqual(r.run.map((x) => x.agent), ['architect', 'builder', 'builder']);
  assert.match(r.run[1].task, /review-part-1\.md/);
  // A finding the reviewer proved with a failing test goes to Sonnet, even when the review names the architect.
  p.commit({ 'tests/neg.test.mjs': 'import { test } from "node:test"; import assert from "node:assert"; import { double } from "../src/b.mjs";\ntest("doubles negatives", () => assert.equal(double(-2), -4.5));\n' }, 'review: failing test');
  p.put('.artifacts/build/review.md', 'tests: 2/2\n- [P2] src/b.mjs: rounds wrong → fix (agent: architect) test: tests/neg.test.mjs\n');
  p.put('.artifacts/build/review-part-1.md', 'tests: 2/2\n- [P2] src/a.mjs: unclear name → rename (agent: builder)\n');
  r = next();
  assert.equal(r.step, 'fixes');
  assert.deepEqual(r.run.map((x) => x.agent), ['builder'], 'both findings are routine work');
  assert.match(r.run[0].task, /rounds wrong[\s\S]*unclear name/, 'the slice review\'s findings count too');
  // The fixer weakens the reviewer's test instead: sent back to the architect as a P1.
  p.commit({ 'tests/neg.test.mjs': 'import { test } from "node:test";\ntest("doubles negatives", () => {});\n' }, 'cheat');
  r = next();
  assert.equal(r.step, 're-review');
  p.put('.artifacts/build/review-2.md', 'tests: 3/3\nAll fixed.\n');
  r = next();
  assert.equal(r.step, 'fixes');
  assert.equal(r.run[0].agent, 'architect');
  assert.match(r.run[0].task, /changed the review's failing test/);
  // Put right; then done, with the undo line: no migration, so it can be undone.
  p.commit({ 'tests/neg.test.mjs': 'import { test } from "node:test"; import assert from "node:assert"; import { double } from "../src/b.mjs";\ntest("doubles negatives", () => assert.equal(double(-2), -4));\n' }, 'fixed');
  r = next();
  assert.equal(r.step, 'done', JSON.stringify(r));
  assert.equal(r.undoable, true);
  assert.match(r.undo, /can be undone/);
  // The report opens in the founder's words: what people can do now (the spec's stories), how to try it, the undo line;
  // the engineering detail sits below.
  const report = readFileSync(join(p.dir, '.artifacts', 'build', 'report.md'), 'utf8');
  assert.match(report, /^# What's new in runner-\w+\n\n- Add\. Adds\.\n- Double\. Doubles\.\n\n\*\*Try it before you say yes: ask me to start it[^\n]*\*\*\n\nThis change \*\*can be undone\*\*[^\n]*\n\n## For the curious\n[\s\S]*Tickets:\*\* 2 \(ticket a: green, ticket b: green\)/, 'the count first, then each ticket by name (an id of 2 alone read as two tickets)');
  assert.deepEqual(r.whatsNew, ['Add. Adds.', 'Double. Doubles.']);
  // With no GitHub copy the chat guessed where the work was ("straight onto main, you can't undo it"; E1, C8).
  assert.match(r.where, /own copy on this computer.*main version hasn't changed/);
  assert.match(r.ask, /main version\?$/);
  assert.match(r.onYes, /git merge/);
  assert.doesNotMatch(r.undo, /one click/, 'there is no button without GitHub');
});

test('build.mjs: a change to saved data is a one-way door in the done reply', () => {
  const p = product();
  p.commit({ 'supabase/migrations/001_init.sql': 'create table x (id int);\n' }, 'pre-existing');
  const next = (...a) => JSON.parse(spawnSync('node', [script('build.mjs'), 'next', '--dir', p.dir, '--no-push', ...a], { encoding: 'utf8', env: p.env }).stdout);
  next('--spec', 'spec.md');
  p.commit({ '.artifacts/build/context.md': 'x', '.artifacts/build/plan-review.md': 'x', 'src/a.mjs': 'export const add = (a, b) => a + b;\n',
    'src/b.mjs': 'export const double = (n) => n * 2;\n', 'tests/a.test.mjs': skeletonFiles['tests/a.test.mjs'], 'tests/b.test.mjs': skeletonFiles['tests/b.test.mjs'],
    'supabase/migrations/002_add.sql': 'alter table x add column y int;\n' }, 'core with a migration');
  assert.equal(next().step, 'review');
  p.put('.artifacts/build/review.md', 'tests: 2/2\nNo findings.\n');
  // R3: a power cut paused this build for hours; the report said "about 321 min" for a few minutes of work.
  const ledgerFile = join(p.dir, '.artifacts', 'build', 'run.json');
  writeFileSync(ledgerFile, JSON.stringify({ ...JSON.parse(readFileSync(ledgerFile, 'utf8')), started: new Date(Date.now() - 5 * 3600_000).toISOString() }));
  const r = next();
  assert.equal(r.step, 'done', JSON.stringify(r));
  const took = readFileSync(join(p.dir, '.artifacts', 'build', 'report.md'), 'utf8').match(/\*\*Took:\*\*[^\n]*/)[0];
  assert.match(took, /end to end, with a pause/, took);
  assert.doesNotMatch(took, /\$/, 'never dollars: the chat repeats them (E1, C6)');
  assert.match(readFileSync(join(p.dir, '.artifacts', 'build', 'report.md'), 'utf8'), /\*\*Review found:\*\*/, 'found, not open: they were fixed');
  assert.equal(r.undoable, false);
  assert.match(r.undo, /can't easily be undone\*\*: it changes how saved data is stored\. Try it carefully/);
  assert.doesNotMatch(r.undo, /\.sql/, 'no file names in the founder\'s line');
  assert.match(readFileSync(join(p.dir, '.artifacts', 'build', 'report.md'), 'utf8'), /Hard to undo, because of:\*\* [^\n]*002_add\.sql/);
});

test('the runner: decided tickets in one folder go to one builder; each is still checked, and one that fails is retried alone', () => {
  const p = product('3');
  p.next('--spec', 'spec.md');
  p.commit(skeletonFiles, 'skeleton');
  let r = p.next();
  assert.equal(r.step, 'tickets', JSON.stringify(r));
  assert.deepEqual(r.grouped, ['a', 'b'], 'both touch src/');
  assert.equal(r.run.length, 1);
  assert.equal(r.run[0].agent, 'builder');
  assert.match(r.run[0].task, /Packets, in this order: .*a\.md, .*b\.md[\s\S]*a: node .*prove a --dir[\s\S]*b: node .*prove b --dir/);
  assert.equal(r.run[0].cwd, p.dir, 'a group works in the main checkout, never in a copy');
  // a done right, b left failing: a is green, b goes back alone.
  p.commit({ 'src/a.mjs': 'export const add = (a, b) => a + b;\n' }, 'a');
  r = p.next();
  const L = p.ledger();
  assert.equal(L.tickets.a.status, 'green');
  assert.equal(L.tickets.b.status, 'open');
  assert.match(L.tickets.b.feedback, /unit tests tests\/b\.test\.mjs/);
  assert.equal(r.step, 'tickets');
  assert.equal(r.grouped, undefined);
  assert.deepEqual(p.ledger().pending.items.map((i) => i.id), ['b']);
  assert.match(r.run[0].task, /Your last try didn't pass/);
  p.commit({ 'src/b.mjs': 'export const double = (n) => n * 2;\n' }, 'b');
  assert.equal(p.next().step, 'review');
  // Grouping off: the same tickets run at once in their own copies, as before.
  const q = product('1'); q.next('--spec', 'spec.md'); q.commit(skeletonFiles, 'skeleton');
  assert.equal(q.next().parallel, true);
});

test('agents stay out of the plugin: their prompt says so, and a step that changes a git-checkout plugin stops the run', async () => {
  const { headless } = await import('../plugin/scripts/headless.mjs');
  const root = mkdtempSync(join(tmpdir(), 'guard-'));
  const fakePlugin = join(root, 'plugin'); const work = join(root, 'product');
  mkdirSync(join(fakePlugin, 'agents'), { recursive: true }); mkdirSync(work, { recursive: true });
  writeFileSync(join(fakePlugin, 'agents', 'builder.md'), '---\nmodel: sonnet\ntools: Read\n---\nYou build.\n');
  const g = (...a) => execFileSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { cwd: fakePlugin, encoding: 'utf8' });
  g('init', '-q'); g('add', '-A'); g('commit', '-q', '-m', 'plugin');
  // A fake claude: records its prompt; with "touch the plugin" in it, writes into the plugin's folder.
  const fake = join(root, 'claude.mjs'); const seen = join(root, 'prompt.txt');
  writeFileSync(fake, [
    "import { readFileSync, writeFileSync } from 'node:fs';",
    "import { execFileSync } from 'node:child_process';",
    "const input = readFileSync(0, 'utf8');",
    `writeFileSync(${JSON.stringify(seen)}, input);`,
    `if (input.includes('touch the plugin')) writeFileSync(${JSON.stringify(join(fakePlugin, 'agents', 'builder.md'))}, 'changed');`,
    // A person tidying the plugin while a step runs (commit or undo) makes it cleaner, not changed.
    `if (input.includes('tidy the plugin')) execFileSync('git', ['checkout', '--', 'agents/builder.md'], { cwd: ${JSON.stringify(fakePlugin)} });`,
    "console.log(JSON.stringify({ result: 'PASS', total_cost_usd: 0.1, duration_ms: 1000, num_turns: 2 }));",
  ].join('\n'));
  process.env.FOUNDER_CLAUDE = `node "${fake}"`;
  try {
    const agents = headless({ plugin: fakePlugin, folder: join(work, '.artifacts'), cwd: work });
    const ok = await agents.all([{ agent: 'builder', brief: 'b.md', task: 'build it' }], 'tickets');
    assert.equal(ok.error, undefined);
    assert.match(readFileSync(seen, 'utf8'), /read it and run its scripts, but never change it\. Work only in .*product/);
    const bad = await agents.all([{ agent: 'builder', brief: 'b.md', task: 'touch the plugin' }], 'fixes');
    assert.match(bad.error, /An agent in this step \(fixes\) changed the plugin's own files[^:]*: agents\/builder\.md\. They're left as they are/);
    const tidied = await agents.all([{ agent: 'builder', brief: 'b.md', task: 'tidy the plugin' }], 'verify');
    assert.equal(tidied.error, undefined, 'fewer changes than before is no reason to stop (T4 stopped on an empty list)');
  } finally { delete process.env.FOUNDER_CLAUDE; }
});

test('prove: work left uncommitted is not done yet', () => {
  const p = product();
  p.next('--spec', 'spec.md');
  p.commit(skeletonFiles, 'skeleton');
  p.next();
  p.commit({ 'src/a.mjs': 'export const add = (a, b) => a + b;\n' }, 'a');
  writeFileSync(join(p.dir, 'src', 'a.mjs'), 'export const add = (a, b) => b + a;\n');
  const r = spawnSync('node', [script('build.mjs'), 'prove', 'a', '--dir', p.dir], { encoding: 'utf8', env: p.env });
  assert.equal(r.status, 1);
  assert.match(r.stdout, /uncommitted changes: commit them[\s\S]*src\/a\.mjs/);
  p.git('commit', '-qam', 'a, tidied');
  assert.equal(spawnSync('node', [script('build.mjs'), 'prove', 'a', '--dir', p.dir], { encoding: 'utf8', env: p.env }).status, 0);
});

test('what\'s new: each story in a few words, not the whole "As a user, I want…, so that…" line', async () => {
  const { plainStory } = await import('../plugin/scripts/lib.mjs');
  assert.equal(plainStory('**See the total.** As a user, I want to see the total of my counts above the list, so that I know my overall count.'), 'See the total.');
  assert.equal(plainStory('As a user, I want to delete a tally I no longer need, so that the list stays short.'), 'Delete a tally I no longer need.');
  assert.equal(plainStory('**Add.** Adds.'), 'Add. Adds.');
  assert.equal(plainStory('Plan the week. People pick 7 dinners. [S1]'), 'Plan the week. People pick 7 dinners.');
});

test('template: the Next.js dev badge is off, so it never covers a link in screenshots', () => {
  assert.match(readFileSync(join(plugin, 'templates', 'product', 'apps', 'web', 'next.config.ts'), 'utf8'), /devIndicators: false/);
});

test('build.mjs: a key in the build\'s commits stops it before anything ships, even on a build that never pushes', () => {
  // A stand-in gitleaks that scans the commit range it's given, as the real one does (CI machines don't have it).
  const bin = mkdtempSync(join(tmpdir(), 'gitleaks-bin-'));
  writeFileSync(join(bin, 'gitleaks.mjs'), [
    "import { execFileSync } from 'node:child_process'; import { writeFileSync } from 'node:fs';",
    "const a = process.argv.slice(2); const opt = (k) => a[a.indexOf(k) + 1];",
    "if (a[0] === 'version') { console.log('8.0.0'); process.exit(0); }",
    "const diff = execFileSync('git', ['-C', opt('--source'), 'log', '-p', ...(a.includes('--log-opts') ? [opt('--log-opts')] : [])], { encoding: 'utf8' });",
    "const hit = diff.includes('sk_live_TESTKEY123');",
    "writeFileSync(opt('--report-path'), JSON.stringify(hit ? [{ File: 'src/pay.mjs', StartLine: 1, RuleID: 'stripe-access-token' }] : []));",
    "process.exit(hit ? 3 : 0);",
  ].join('\n'));
  writeFileSync(join(bin, 'gitleaks.cmd'), `@node "${join(bin, 'gitleaks.mjs')}" %*\r\n`);
  writeFileSync(join(bin, 'gitleaks'), `#!/bin/sh\nexec node "${join(bin, 'gitleaks.mjs')}" "$@"\n`, { mode: 0o755 });
  const build = (p) => {
    const env = { ...p.env, PATH: `${bin}${process.platform === 'win32' ? ';' : ':'}${p.env.PATH ?? p.env.Path}` };
    const next = (...a) => JSON.parse(spawnSync('node', [script('build.mjs'), 'next', '--dir', p.dir, '--no-push', ...a], { encoding: 'utf8', env }).stdout);
    next('--spec', 'spec.md');
    return next;
  };
  const core = { '.artifacts/build/context.md': 'x', '.artifacts/build/plan-review.md': 'x', 'src/a.mjs': 'export const add = (a, b) => a + b;\n',
    'src/b.mjs': 'export const double = (n) => n * 2;\n', 'tests/a.test.mjs': skeletonFiles['tests/a.test.mjs'], 'tests/b.test.mjs': skeletonFiles['tests/b.test.mjs'] };

  const leaky = product(); const next = build(leaky);
  leaky.commit({ ...core, 'src/pay.mjs': 'export const key = "sk_live_TESTKEY123";\n' }, 'core, with a key pasted in');
  assert.equal(next().step, 'review');
  leaky.put('.artifacts/build/review.md', 'tests: 2/2\nNo findings.\n');
  const r = next();
  assert.equal(r.step, 'needs-you', JSON.stringify(r));
  assert.match(r.say, /key or password[\s\S]*src\/pay\.mjs[\s\S]*Nothing was sent anywhere/);
  assert.ok(!r.say.includes('sk_live_TESTKEY123'), 'the key itself is never repeated');

  const clean = product(); const next2 = build(clean);
  clean.commit(core, 'core');
  next2(); clean.put('.artifacts/build/review.md', 'tests: 2/2\nNo findings.\n');
  assert.equal(next2().step, 'done');
  assert.match(readFileSync(join(clean.dir, '.artifacts', 'build', 'report.md'), 'utf8'), /\*\*Secret scan:\*\* no keys or passwords in this build's commits/);
});

test('build.mjs: an app too slow to start for the browser tests is tried once more, never sent to fixers as a code bug', () => {
  // R3, after a power cut: the dev server took over 2 minutes, Playwright gave up, and the runner spent two fix rounds
  // on "[P1] the full e2e fails" when nothing in the code was wrong.
  const core = { '.artifacts/build/context.md': 'x', '.artifacts/build/plan-review.md': 'x', 'src/a.mjs': 'export const add = (a, b) => a + b;\n',
    'src/b.mjs': 'export const double = (n) => n * 2;\n', 'tests/a.test.mjs': skeletonFiles['tests/a.test.mjs'], 'tests/b.test.mjs': skeletonFiles['tests/b.test.mjs'] };
  const slowStart = (p, startsOnRetry) => {
    // A stand-in browser-test command: the app "times out" starting; with startsOnRetry, the second start is warm.
    p.put('e2e.mjs', `import { existsSync, writeFileSync } from 'node:fs';\nif (${startsOnRetry} && existsSync('.warm')) { console.log('24 passed'); process.exit(0); }\nwriteFileSync('.warm', 'x');\nconsole.log('Error: Timed out waiting 120000ms from config.webServer.');\nprocess.exit(1);\n`);
    p.put('.gitignore', '.artifacts/\n.warm\n');
    p.put('product/services.json', JSON.stringify({ commands: { testFiles: 'node --test {files}', test: 'node --test', check: 'node -e 0', typecheck: 'node -e 0', e2e: 'node e2e.mjs' } }));
    p.git('add', '-A'); p.git('commit', '-q', '-m', 'browser tests');
    const next = (...a) => JSON.parse(spawnSync('node', [script('build.mjs'), 'next', '--dir', p.dir, '--no-push', ...a], { encoding: 'utf8', env: p.env }).stdout);
    next('--spec', 'spec.md');
    p.commit(core, 'core');
    assert.equal(next().step, 'review');
    p.put('.artifacts/build/review.md', 'tests: 2/2\nNo findings.\n');
    return { r: next(), next, p };
  };
  const warm = slowStart(product(), true).r;
  assert.equal(warm.step, 'done', `a warm second start passes: ${JSON.stringify(warm).slice(0, 300)}`);
  const run = slowStart(product(), false); const cold = run.r;
  assert.equal(cold.step, 'needs-you', JSON.stringify(cold).slice(0, 300));
  assert.match(cold.say, /couldn't start the app in time[\s\S]*not your code/);
  // The founder closes other apps and says "carry on": the tests run again, and now the app starts.
  run.p.put('e2e.mjs', "console.log('24 passed');\n"); run.p.git('add', '-A'); run.p.git('commit', '-q', '-m', 'faster computer');
  assert.equal(run.next().step, 'done', 'carry on re-runs the tests instead of reading the old failure');
});

test('the runner: a review that wrote nothing (its agent hit a usage limit) is asked again, not counted (C8)', () => {
  const p = product();
  p.next('--spec', 'spec.md');
  p.commit({ '.artifacts/build/context.md': 'x', '.artifacts/build/plan-review.md': 'x', '.artifacts/build/flows.md': 'x',
    'src/a.mjs': 'export const add = (a, b) => a + b;\n', 'tests/a.test.mjs': skeletonFiles['tests/a.test.mjs'],
    'src/b.mjs': 'export const double = (n) => n * 2;\n', 'tests/b.test.mjs': skeletonFiles['tests/b.test.mjs'] }, 'core');
  assert.equal(p.next().step, 'review');
  // The reviewer only relayed a limit: no review.md. Resuming must not skip the review.
  const r = p.next();
  assert.equal(r.step, 'review', JSON.stringify(r));
  assert.ok(!p.ledger().reviews, 'no review counted');
  p.put('.artifacts/build/review.md', 'tests: ok\nNo findings.\n');
  assert.notEqual(p.next().step, 'review');
  assert.equal(p.ledger().reviews, 1);
});

test('build.mjs: a screen named for deleting (a confirm dialog) is not a one-way door; deleting code is (C14)', () => {
  const p = product();
  p.next('--spec', 'spec.md');
  p.commit({ '.artifacts/build/context.md': 'x', '.artifacts/build/plan-review.md': 'x', 'src/a.mjs': 'export const add = (a, b) => a + b;\n',
    'src/b.mjs': 'export const double = (n) => n * 2;\n', 'tests/a.test.mjs': skeletonFiles['tests/a.test.mjs'], 'tests/b.test.mjs': skeletonFiles['tests/b.test.mjs'],
    'src/components/confirm-delete-dialog.tsx': 'export const D = () => null;\n' }, 'core with a dialog');
  assert.equal(p.next().step, 'review');
  p.put('.artifacts/build/review.md', 'tests: 2/2\nNo findings.\n');
  const r = p.next();
  assert.equal(r.step, 'done', JSON.stringify(r));
  assert.equal(r.undoable, true, r.undo);
});

// C6 and C9 both built on `build/specs` (the folder every spec is in): a founder's second feature couldn't start.
test('build.mjs: each feature gets a branch named after it, and a second build starts after the first is merged (C9)', () => {
  const p = product();
  const spec = '# Spec\n\n## User stories\n\n1. **Add.** Adds.\n2. **Double.** Doubles.\n';
  p.commit({ 'docs/specs/0001-reset-a-tally.md': spec, 'docs/specs/0002-rename-a-tally.md': spec }, 'specs');
  p.next('--spec', 'docs/specs/0001-reset-a-tally.md');
  assert.equal(p.ledger().branch, 'build/reset-a-tally');
  p.commit({ '.artifacts/build/context.md': 'x', '.artifacts/build/plan-review.md': 'x', 'src/a.mjs': 'export const add = (a, b) => a + b;\n',
    'src/b.mjs': 'export const double = (n) => n * 2;\n', 'tests/a.test.mjs': skeletonFiles['tests/a.test.mjs'], 'tests/b.test.mjs': skeletonFiles['tests/b.test.mjs'] }, 'core');
  p.next();
  p.put('.artifacts/build/review.md', 'tests: 2/2\nNo findings.\n');
  const done = p.next();
  assert.equal(done.step, 'done', JSON.stringify(done));
  // The founder says yes: the line the runner gave works as it is, and the next feature starts.
  const r = spawnSync(done.onYes, { cwd: p.dir, shell: true, encoding: 'utf8', env: { ...p.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' } });
  assert.equal(r.status, 0, r.stderr);
  assert.match(p.git('log', '-1', '--format=%s', 'main'), /Merge branch/);
  p.next('--spec', 'docs/specs/0002-rename-a-tally.md');
  assert.equal(p.ledger().branch, 'build/rename-a-tally');
});
