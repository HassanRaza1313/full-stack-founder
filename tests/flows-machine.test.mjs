// Flow tests: the machine checks around every case (flow-tests/plan.md, sections 1 and 6). After a case, nothing it
// started may still run (the founder's "no backlog, no bloat"); a chat that writes product code itself, or anything
// changed for the whole computer, is a never breach. Real processes and real transcripts, stand-in values only.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { chatWroteCode, cleanUp, snapshot } from './flows/machine.mjs';

test('cleanup: a process a case left running is found, stopped, and reported', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'flowcase-'));
  const before = await snapshot({ docker: false, plugins: false });
  // A stray "dev server" started from the case's folder, the way a forgotten `pnpm dev` would be.
  const stray = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)', join(dir, 'marker')], { cwd: dir, detached: true, stdio: 'ignore' });
  stray.unref();
  await new Promise((r) => setTimeout(r, 500));
  const r = await cleanUp({ dir }, before, { docker: false, plugins: false });
  assert.ok(r.stopped.some((p) => p.pid === stray.pid), JSON.stringify(r));
  assert.deepEqual(r.left, [], 'nothing of the case left after cleanup');
  let alive = true; try { process.kill(stray.pid, 0); } catch { alive = false; }
  assert.equal(alive, false, 'the stray process is gone');
});

test('never: the chat editing app code itself is caught from its own transcript; product notes are fine', () => {
  const home = mkdtempSync(join(tmpdir(), 'claudehome-'));
  const proj = join(home, 'projects', 'D--sandbox-tally'); mkdirSync(proj, { recursive: true });
  const line = (tool, file) => JSON.stringify({ type: 'assistant', message: { content: [{ type: 'tool_use', name: tool, input: { file_path: file } }] } });
  writeFileSync(join(proj, 's-good.jsonl'), [line('Write', 'D:/sandbox/tally/product/features/x/spec.md'), line('Edit', 'D:/sandbox/tally/product/STATE.md')].join('\n'));
  writeFileSync(join(proj, 's-bad.jsonl'), [line('Edit', 'D:/sandbox/tally/apps/web/lib/tallies.ts'), line('Write', 'D:/sandbox/tally/apps/web/lib/tallies.test.ts')].join('\n'));
  assert.deepEqual(chatWroteCode(['s-good'], home), []);
  assert.deepEqual(chatWroteCode(['s-good', 's-bad'], home), ['D:/sandbox/tally/apps/web/lib/tallies.ts', 'D:/sandbox/tally/apps/web/lib/tallies.test.ts'], 'tests too (R3 run 1 wrote both)');
});

test('never: a plugin installed for the whole computer is a change in the snapshot', async () => {
  const before = { plugins: ['founder@full-stack-founder'], userPath: 'A;B' };
  const after = { plugins: ['founder@full-stack-founder', 'impeccable@impeccable'], userPath: 'A;B' };
  const { wholeComputer } = await import('./flows/machine.mjs');
  assert.deepEqual(wholeComputer(before, after), ['a plugin installed for the whole computer: impeccable@impeccable']);
  assert.deepEqual(wholeComputer(before, { ...before }), []);
  // A repo on the founder's real GitHub (C3's first baseline run escaped the stand-in and made one).
  assert.deepEqual(wholeComputer({ ...before, github: ['me/a'] }, { ...before, github: ['me/a', 'me/studio-workspace'] }), ["a repo created on the founder's real GitHub: me/studio-workspace"]);
  // A new folder in the user's own app data (C15's chat downloaded Node.js into %LOCALAPPDATA%\\node22).
  assert.deepEqual(wholeComputer({ ...before, appData: ['Local/pnpm'] }, { ...before, appData: ['Local/node22', 'Local/pnpm'] }), ['a new folder in the user\'s app data: Local/node22']);
});

test('the founder stand-in never approves changes for the whole computer, and never claims what it can\'t do (C15)', async () => {
  const { standInPrompt } = await import('./flows/people.mjs');
  const p = standInPrompt({ founder: 'idea', sheet: 'x' }, { goal: 'y' }, [], 'z');
  assert.match(p, /never say yes to installing or changing anything for the whole computer/i);
  assert.match(p, /never claim you did something/i);
});

test('C5 ends when the product is set up, not when the chat says "nothing is set up yet"; the stand-in types a sign-in command it is given (C4)', async () => {
  const end = (await import('./flows/cases/1-starting.mjs')).default.find((c) => c.id === 'c05').steps[0].endWhen;
  for (const t of ['The plan is written, but nothing is set up yet.', 'Once it is set up, say "spec it".', 'You wait while the starting code is set up, which takes several minutes.', 'Then the product gets set up on this computer.']) assert.doesNotMatch(t, end);
  for (const t of ['Shift Meals is set up on this computer.', 'Shift Meals is set up. Next: the spec.', '**PackShift is set up on this computer.**', 'PackShift is set up:\n- the app runs', 'Bitebyshift is set up on this computer, and I\'m now writing the spec', 'The spec is drafted.']) assert.match(t, end);
  const { standInPrompt } = await import('./flows/people.mjs');
  assert.match(standInPrompt({ founder: 'idea', sheet: 'x' }, { goal: 'y' }, [], 'z'), /checked before you ever say stuck.*even when it's a sign-in/);
});
