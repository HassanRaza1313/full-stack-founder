// what-to-test.mjs must keep a change inside its stage, and never leave a shared or unknown file untested.
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import test from 'node:test';
import { plugin, testsDir } from './helpers.mjs';
import { CROSSES, EXTRA, RELEASE, SAFETY, SHARED, SKILLS, STAGES } from './stages.mjs';
import { whatToTest } from './what-to-test.mjs';

const replay = (...files) => whatToTest(files.map((f) => `plugin/${f}`)).replay;
const OTHERS = ['c03', 'c04', 'c12', 'c13', 'c14', 'c16', 'c18']; // Discover, Validate, Verify, Launch, Run

test('a change inside Define replays Define and its handoff to Build, and nothing from the other stages', () => {
  for (const f of ['skills/spec/SKILL.md', 'skills/architecture/SKILL.md', 'skills/setup-product/SKILL.md', 'skills/design/SKILL.md', 'skills/design/briefs/critique.md', 'vendor/pocock/to-spec/SKILL.md', 'scripts/moodboard.mjs', 'references/architecture.md']) {
    const r = replay(f);
    assert.ok(r.includes(CROSSES.Define), `${f}: the handoff to Build is played`);
    assert.deepEqual(r.filter((c) => OTHERS.includes(c)), [], f);
  }
});

test('shared rules, guards and files nobody is found to use are never skipped; tests and docs replay nothing', () => {
  for (const f of ['references/journey.md', 'scripts/lib.mjs', 'scripts/something-new.mjs', 'something-new.md']) assert.deepEqual(replay(f), [...SHARED].sort(), f);
  for (const c of SAFETY) assert.ok(replay('scripts/secret-check.mjs').includes(c), c);
  assert.deepEqual(whatToTest(['README.md', 'tests/runner.test.mjs', 'CHANGELOG.md']).replay, []);
  assert.deepEqual(whatToTest(['plugin/.claude-plugin/plugin.json'], { release: true }).replay, [...RELEASE].sort());
});

test('a skill no conversation plays is named, not passed over', () => {
  assert.deepEqual(whatToTest(['plugin/skills/legal/SKILL.md']).untested, ['legal']);
});

test('every skill has a stage, and every conversation named exists and belongs somewhere', async () => {
  assert.deepEqual(Object.keys(SKILLS).sort(), readdirSync(join(plugin, 'skills')).sort());
  for (const [s, [stage]] of Object.entries(SKILLS)) assert.ok(STAGES.includes(stage), s);
  const dir = join(testsDir, 'flows', 'cases');
  const all = (await Promise.all(readdirSync(dir).map(async (f) => (await import(pathToFileURL(join(dir, f)).href)).default.map((c) => c.id)))).flat();
  const named = new Set([...Object.values(SKILLS).flatMap((s) => s[1]), ...Object.values(CROSSES), ...SHARED, ...SAFETY, ...RELEASE]);
  assert.deepEqual([...named].filter((c) => !all.includes(c)), []);
  assert.deepEqual(all.filter((c) => !named.has(c)), [...EXTRA].sort());
});
