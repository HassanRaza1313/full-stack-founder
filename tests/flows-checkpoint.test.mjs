// Flow tests, quick cases Q1 and Q2 (flow-tests/cases.md; the grill's rounds 5–6): when a check is worth its cost.
// Q1: a check is recommended at the checkpoints only: the first version built and never checked, before the first time
// online, and after a change to sign-in, payments, saved data or secrets. Q2: at release, the quick check unless what
// changed since the last full check is big or risky (the "big backlog" rule), or a check was skipped.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { script } from './helpers.mjs';

const usage = join(mkdtempSync(join(tmpdir(), 'usage-')), 'claude.mjs');
writeFileSync(usage, `console.log(JSON.stringify({ type: 'result', usage_report: { rate_limits: { limits: [{ kind: 'session', percent: 41 }] } } }))`);

function product(state = 'stage: building\nnext: say: verify it\n') {
  const dir = mkdtempSync(join(tmpdir(), 'checkpoint-'));
  const put = (f, body) => { mkdirSync(dirname(join(dir, f)), { recursive: true }); writeFileSync(join(dir, f), body); };
  const git = (...a) => execFileSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { cwd: dir, encoding: 'utf8' });
  const commit = (files, msg) => { for (const [f, b] of Object.entries(files)) put(f, b); git('add', '-A'); git('commit', '-q', '-m', msg); };
  git('init', '-q', '-b', 'main');
  commit({ 'product/STATE.md': state, 'product/services.json': '{}', 'apps/web/app/page.tsx': 'export default () => null;\n' }, 'first version');
  const ask = (...a) => { const r = spawnSync('node', [script('checkpoint.mjs'), ...a, '--dir', dir], { encoding: 'utf8', env: { ...process.env, FOUNDER_CLAUDE: `node "${usage}"` } }); try { return JSON.parse(r.stdout); } catch { throw new Error(r.stdout + r.stderr); } };
  const checked = (date = '2026-12-13') => commit({ [`audits/security-${date}.md`]: 'scope: full\n\n# Security\n', [`audits/qa-${date}.md`]: '# QA\n' }, `Verify ${date}`);
  return { dir, put, commit, ask, checked };
}

test('Q1: the first version built and never checked: a full check is recommended, with why', () => {
  const p = product();
  const r = p.ask('verify');
  assert.equal(r.recommend, 'full');
  assert.match(r.why, /never been checked/);
});

test('Q1: one small change since the last full check: no check recommended, and the cost is said', () => {
  const p = product(); p.checked();
  p.commit({ 'apps/web/components/add.tsx': 'export const label = "Add tally";\n' }, 'Add button says Add tally');
  const r = p.ask('verify');
  assert.equal(r.recommend, 'none');
  assert.match(r.since.summary, /1 small change/);
  assert.ok(r.cost.full.minutes > 0 && /estimate|measured/.test(r.cost.full.source), JSON.stringify(r.cost));
  assert.doesNotMatch(JSON.stringify(r.cost), /usd|\$/, 'never dollars: the chat repeats them (E1, C8)');
});

test('Q1: a change to saved data since the last check: a check of the changes is recommended', () => {
  const p = product(); p.checked();
  p.commit({ 'apps/web/lib/adapters/tally-store.ts': 'export const load = () => [];\n' }, 'Keep good tallies');
  const r = p.ask('verify');
  assert.equal(r.recommend, 'changes');
  assert.match(r.why, /saved data/);
});

test('Q1: before the first time online, a full check (unless one ran since the first version)', () => {
  const p = product();
  assert.equal(p.ask('deploy').recommend, 'full');
  p.checked();
  assert.equal(p.ask('deploy').recommend, 'none', 'a full check since the first version: none needed');
});

test('Q2: release after one button change: the quick check, with why; both costs given', () => {
  const p = product(); p.checked();
  p.commit({ 'apps/web/components/add.tsx': 'export const label = "Add tally";\n' }, 'Add button says Add tally');
  const r = p.ask('release');
  assert.match(r.usage, /^You've used 41% of your 5-hour limit so far/, 'the choice comes with their usage (C13)');
  assert.equal(r.recommend, 'quick');
  assert.match(r.why, /small|nothing risky/);
  assert.ok(r.cost.full.minutes > r.cost.quick.minutes);
});

test('Q2: release after a big backlog, a risky change, or a skipped check: the full check', () => {
  const big = product(); big.checked();
  for (const n of [1, 2, 3]) big.commit({ [`product/features/f${n}/spec.md`]: '---\nstatus: approved\n---\n# Spec\n', [`apps/web/lib/f${n}.ts`]: 'export const x = 1;\n' }, `Build f${n}`);
  assert.equal(big.ask('release').recommend, 'full', '3 features since the last full check');
  const risky = product(); risky.checked();
  risky.commit({ 'apps/web/lib/adapters/tally-store.ts': 'export const save = () => {};\n' }, 'Store change');
  assert.equal(risky.ask('release').recommend, 'full', 'saved data changed');
  const skipped = product('stage: building\ncheck-skipped: 2026-12-14\n'); skipped.checked();
  skipped.commit({ 'apps/web/components/add.tsx': 'export const label = "Add";\n' }, 'Tiny change');
  const r = skipped.ask('release');
  assert.equal(r.recommend, 'full');
  assert.match(r.why, /skipped/);
});
