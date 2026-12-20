// What a job costs the founder, said only when it's known: the exact share of their limit used now, what their own past
// jobs took, and what this one took once it's done. Never a guessed dollar or percentage (decided 2026-12-20).
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const plugin = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'plugin');

// A stand-in `claude` that answers /usage as Claude Code 2.1.332 does, with the percentage the test sets.
function machine() {
  const dir = mkdtempSync(join(tmpdir(), 'usage-'));
  const fake = join(dir, 'claude.mjs');
  writeFileSync(fake, `import { readFileSync } from 'node:fs';
const limits = JSON.parse(readFileSync(${JSON.stringify(join(dir, 'limits.json'))}, 'utf8'));
console.log(JSON.stringify({ type: 'system', subtype: 'init' }));
console.log(JSON.stringify({ type: 'assistant', usage_report: { session: { total_cost_usd: 0 }, rate_limits: limits && { limits } } }));
console.log(JSON.stringify({ type: 'result', result: 'ok' }));`);
  const set = (limits) => writeFileSync(join(dir, 'limits.json'), JSON.stringify(limits));
  const session = (percent, resets = '2026-12-20T06:00:00+00:00', week = 3) => set([
    { kind: 'session', percent, resets_at: resets }, { kind: 'weekly_all', percent: week, resets_at: '2026-12-27T01:00:00+00:00' }]);
  const run = (...a) => JSON.parse(spawnSync('node', [join(plugin, 'scripts', 'usage.mjs'), ...a], { encoding: 'utf8',
    env: { ...process.env, TZ: 'UTC', FOUNDER_STATE_DIR: join(dir, 'state'), FOUNDER_CLAUDE: `node "${fake}"` } }).stdout);
  return { dir, set, session, run };
}

test('usage: before a job, the exact share used now and no forecast; after it, what it really took; next time, their own past jobs', () => {
  const m = machine();
  m.session(18);
  const before = m.run('start', 'build', '--dir', m.dir);
  assert.match(before.say, /used 18% of your 5-hour limit.*resets at/);
  assert.doesNotMatch(before.say, /\$|token|last/i, 'the first time, nothing is guessed');
  m.session(31);
  const after = m.run('end', 'build', '--dir', m.dir);
  assert.match(after.say, /about 13% of your 5-hour limit/);
  assert.match(after.say, /31%/);
  assert.match(m.run('start', 'build', '--dir', m.dir).say, /Your last build used about 13%/);
});

test('usage: a limit that reset during the job is never subtracted across', () => {
  const m = machine();
  m.session(90); m.run('start', 'build', '--dir', m.dir);
  m.session(12, '2026-12-20T11:00:00+00:00');
  const after = m.run('end', 'build', '--dir', m.dir);
  assert.match(after.say, /limit reset/);
  assert.doesNotMatch(after.say, /-\d|78%/);
  assert.doesNotMatch(m.run('start', 'build', '--dir', m.dir).say, /last build/, 'and it is not kept as a measurement');
});

test('usage: no plan limits (pay-as-you-go), or Claude Code can\'t say: nothing is made up', () => {
  const m = machine();
  m.set(null);
  assert.deepEqual(m.run('start', 'build', '--dir', m.dir), { known: false, say: '' });
  assert.equal(m.run('end', 'never-started', '--dir', m.dir).say, '');
});

test('usage: near the weekly limit, that is said too', () => {
  const m = machine();
  m.session(5, undefined, 92);
  assert.match(m.run().say, /92% of your weekly limit/);
});

test('costs are told as time and the measured limit, never tokens or a forecast in dollars', () => {
  const costs = readFileSync(join(plugin, 'references', 'journey.md'), 'utf8').match(/^- \*\*Costs.*$/m)[0];
  assert.match(costs, /usage\.mjs" start/); assert.match(costs, /usage\.mjs" end/);
  for (const f of ['adopt', 'run', 'ceo', 'prove', 'design']) {
    assert.doesNotMatch(readFileSync(join(plugin, 'skills', f, 'SKILL.md'), 'utf8'), /M tokens|about <tokens>|estimated tokens/, f);
  }
});
