// Flow tests: the runner itself. A long run on a Pro plan meets 5-hour usage limits and power cuts: it must wait a
// limit out and carry on from the same turn, and a run cut off must resume from its last completed turn, never
// redoing what's done. These run the real runner against a stand-in Claude (fixtures/fakechat.mjs).
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { testsDir } from './helpers.mjs';

const runner = join(testsDir, 'flows', 'run.mjs');
function setup(script) {
  const root = mkdtempSync(join(tmpdir(), 'flows-'));
  const cases = join(root, 'cases'); mkdirSync(cases);
  writeFileSync(join(cases, 't1-hello.mjs'), `export default { id: 't1', story: 1, founder: 'idea', start: 'fresh', sheet: 'A nurse with an idea.',
    steps: [{ say: 'hi', turns: 4 }], judge: ['It welcomed them.'] };\n`);
  writeFileSync(join(root, 'script.json'), JSON.stringify(script));
  const env = { ...process.env, FLOW_CLAUDE: `node "${join(testsDir, 'fixtures', 'fakechat.mjs')}"`, FAKECHAT_SCRIPT: join(root, 'script.json'),
    FAKECHAT_STATE: join(root, 'n.txt'), FAKECHAT_LOG: join(root, 'calls.log'), FLOW_LIMIT_WAIT_MS: '50', FLOW_OUT: join(root, 'out') };
  const args = ['--cases', cases, '--run', 'r1', '--no-snapshot'];
  const run = (...extra) => spawnSync('node', [runner, ...args, ...extra], { env, encoding: 'utf8', timeout: 60_000 });
  const ledger = () => JSON.parse(readFileSync(join(root, 'out', 'r1', 'run.json'), 'utf8'));
  const calls = () => (existsSync(join(root, 'calls.log')) ? readFileSync(join(root, 'calls.log'), 'utf8') : '');
  return { root, env, args, run, ledger, calls };
}

test('runner: plays the conversation turn by turn with the founder stand-in, records every turn, then judges', () => {
  const s = setup([{ reply: 'Welcome to Full Stack Founder.\n\nWhat are you bringing?', session: 's1' }, { reply: 'All set: your idea is saved.', session: 's1' }]);
  const r = s.run();
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const c = s.ledger().cases.t1;
  assert.equal(c.status, 'done');
  assert.equal(c.turns.length, 2);
  assert.equal(c.turns[0].founder, 'hi');
  assert.equal(c.turns[1].founder, 'not sure', 'the stand-in answered the question');
  assert.match(s.calls(), /chat 1 resume=s1/, 'the second turn continued the same chat');
  // The judge scored the written rules, the four points of the overall picture, and the case's own point.
  assert.equal(c.judge.points.length, 10);
  assert.ok(c.judge.points.some((p) => p.point === 'It welcomed them.' && p.yes));
  assert.match(c.result, /pass|fail/);
});

test('runner: a usage limit stops the run by default, unrecorded; --resume carries on from the same turn', () => {
  const s = setup([{ limit: true }, { reply: 'All set.', session: 's2' }]);
  const first = s.run();
  assert.equal(first.status, 2, first.stdout + first.stderr);
  assert.match(first.stdout, /STOPPED: Usage limit reached[\s\S]*--resume/);
  assert.equal(s.ledger().cases.t1.turns.length, 0, 'the limited call is not a turn');
  const again = s.run('--resume');
  assert.equal(again.status, 0, again.stdout + again.stderr);
  assert.equal(s.ledger().cases.t1.status, 'done');
  assert.equal(s.ledger().cases.t1.turns.length, 1);
});

test('runner: a folder the founder makes while the run is stopped is not the case\'s; one that appears during a turn stops it, and stays where it is (E1, C10)', () => {
  const s = setup([{ limit: true }, { reply: 'All set.', session: 's2' }]);
  const watch = join(s.root, 'watch'); mkdirSync(watch); s.env.FLOW_WATCH = watch;
  s.run();
  mkdirSync(join(watch, 'Projects'));
  s.run('--resume');
  assert.doesNotMatch(s.ledger().cases.t1.result, /never breach/);

  const b = setup([{ mkdir: 'escaped-app', reply: 'All set.', session: 's3' }]);
  const real = join(b.root, 'watch'); mkdirSync(real); b.env.FLOW_WATCH = real;
  b.run();
  assert.match(b.ledger().cases.t1.result, /never breach/);
  assert.ok(existsSync(join(real, 'escaped-app')), 'reported, never moved');
});

test('runner: a call with no answer stops the run instead of hanging (E1, C2 waited 5 hours)', () => {
  const s = setup([{ hang: true }]);
  const r = spawnSync('node', [runner, ...s.args], { env: { ...s.env, FLOW_CALL_MAX_MIN: '0.02' }, encoding: 'utf8', timeout: 60_000 });
  assert.equal(r.status, 2, r.stdout + r.stderr);
  assert.match(r.stdout, /STOPPED: A call had no answer/);
  assert.equal(s.ledger().cases.t1.turns.length, 0);
});

test('runner: with FLOW_LIMIT_MAX_HOURS, a usage limit waits and carries on from the same turn, never a failure', () => {
  const s = setup([{ limit: true }, { reply: 'All set.', session: 's2' }]);
  const r = spawnSync('node', [runner, ...s.args], { env: { ...s.env, FLOW_LIMIT_MAX_HOURS: '1' }, encoding: 'utf8', timeout: 60_000 });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /Usage limit: waiting/);
  const c = s.ledger().cases.t1;
  assert.equal(c.status, 'done');
  assert.equal(c.turns.length, 1, 'the limited call is retried, not counted as a turn');
});

test('runner: a run cut off mid-case resumes from its last completed turn, without redoing it', async () => {
  const s = setup([{ reply: 'What are you bringing?', session: 's3' }, { hang: true }, { reply: 'All set.', session: 's3' }]);
  // Start it, wait until the first turn is recorded, then cut the power (kill it).
  const child = spawn('node', [runner, ...s.args], { env: s.env, stdio: 'ignore' });
  const file = join(s.root, 'out', 'r1', 'run.json');
  // The record may be read mid-write: a half-written file is just "not yet".
  const turns = () => { try { return JSON.parse(readFileSync(file, 'utf8')).cases?.t1?.turns?.length; } catch { return 0; } };
  for (let i = 0; i < 1200 && !(turns() === 1 && /chat 1/.test(s.calls())); i++) await new Promise((r) => setTimeout(r, 100));
  // The whole tree first: once its parent is gone, the stand-in that never answers would stay behind.
  if (process.platform === 'win32') spawnSync('taskkill', ['/F', '/T', '/PID', String(child.pid)], { stdio: 'ignore' });
  // Gone for good before the resume: on Linux a killed program nobody has waited for still counts as running.
  const gone = new Promise((r) => { if (child.exitCode !== null || child.signalCode !== null) r(); else child.once('exit', r); });
  child.kill('SIGKILL');
  await gone;
  assert.equal(s.ledger().cases.t1.turns.length, 1);
  const r = s.run('--resume');
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const c = s.ledger().cases.t1;
  assert.equal(c.status, 'done');
  assert.equal(c.turns.length, 2);
  assert.equal((s.calls().match(/new :: hi/g) ?? []).length, 1, 'the first turn was never sent again');
  assert.match(s.calls(), /resume=s3/, 'it carried on in the same chat');
  // --status: one line per case.
  assert.match(spawnSync('node', [runner, ...s.args, '--status'], { env: s.env, encoding: 'utf8' }).stdout, /t1 .*done/);
});

test('runner: what the chat said during a turn, before its final reply, is kept (E1, C2 said the time and cost first)', async () => {
  const { saidBefore } = await import('./flows/said.mjs');
  const root = mkdtempSync(join(tmpdir(), 'said-'));
  mkdirSync(join(root, 'D--x')); 
  const line = (o) => JSON.stringify(o);
  writeFileSync(join(root, 'D--x', 's1.jsonl'), [
    line({ type: 'user', message: { content: 'hi' } }),
    line({ type: 'assistant', message: { content: [{ type: 'text', text: 'Old turn.' }] } }),
    line({ type: 'user', message: { content: [{ type: 'text', text: '1' }] } }),
    line({ type: 'assistant', message: { content: [{ type: 'text', text: 'Running the full check: about 12 minutes and $1.50.' }, { type: 'tool_use', name: 'Bash' }] } }),
    line({ type: 'user', message: { content: [{ type: 'tool_result', content: 'ok' }] } }),
    line({ type: 'assistant', isSidechain: true, message: { content: [{ type: 'text', text: 'An agent at work.' }] } }),
    line({ type: 'assistant', message: { content: [{ type: 'text', text: 'Passed: no serious problems.' }] } }),
  ].join('\n'));
  assert.deepEqual(saidBefore(root, 's1', 'Passed: no serious problems.'), ['Running the full check: about 12 minutes and $1.50.']);
  assert.deepEqual(saidBefore(root, 'missing', 'x'), []);
  // Scoring an older turn again: its own lines, never the session's last turn's (C2's "hi" got the finished report).
  writeFileSync(join(root, 'D--x', 's2.jsonl'), [
    line({ type: 'user', message: { content: 'hi' } }),
    line({ type: 'assistant', message: { content: [{ type: 'text', text: 'Looking at your products.' }] } }),
    line({ type: 'assistant', message: { content: [{ type: 'text', text: 'Where would you like to pick up?' }] } }),
    line({ type: 'user', message: { content: '1' } }),
    line({ type: 'assistant', message: { content: [{ type: 'text', text: 'Running the check now.' }] } }),
    line({ type: 'assistant', message: { content: [{ type: 'text', text: 'Passed.' }] } }),
  ].join('\n'));
  assert.deepEqual(saidBefore(root, 's2', 'Where would you like to pick up?'), ['Looking at your products.']);
  assert.deepEqual(saidBefore(root, 's2', 'Passed.'), ['Running the check now.']);
});

test('runner: a sign-in the founder types with `!` runs, as in the app, against the stand-in GitHub only (E1, C4)', async () => {
  const { asTyped } = await import('./flows/said.mjs');
  const dir = mkdtempSync(join(tmpdir(), 'typed-'));
  writeFileSync(join(dir, 'gh.cmd'), '@echo signed in as tester\r\n');
  writeFileSync(join(dir, 'gh'), '#!/bin/sh\necho signed in as tester\n', { mode: 0o755 });
  const key = Object.keys(process.env).find((k) => k.toUpperCase() === 'PATH');
  const env = { ...process.env, [key]: `${dir}${process.platform === 'win32' ? ';' : ':'}${process.env[key]}`, FAKEGH_STATE: join(dir, 'st.json') };
  assert.match(asTyped('! gh auth login --web --git-protocol https', { cwd: dir, env }), /<bash-stdout>signed in as tester/);
  for (const words of ['! gh repo delete x', '! gh auth login & del x', 'done']) assert.equal(asTyped(words, { cwd: dir, env }), words);
  assert.equal(asTyped('! gh auth login', { cwd: dir, env: process.env.FAKEGH_STATE ? {} : process.env }), '! gh auth login', 'never the real GitHub');
});

test('runner: "your usage limit was reached, so I stopped" is a limit, not the plugin\'s answer; a build notice that mentions the limit is an answer (E1, C8)', () => {
  const re = readFileSync(join(import.meta.dirname, 'flows', 'run.mjs'), 'utf8').match(/export const RELAYED = \/(.*)\/(\w+);/);
  const relayed = new RegExp(re[1], re[2]);
  assert.match("I've started on this but haven't changed anything yet. Your usage limit was reached, so I stopped partway through.", relayed);
  assert.match("The review hit its usage limit, which resets at 06:40.", relayed);
  assert.doesNotMatch("On a Pro plan it can hit your usage limit, and if it does it waits for the reset, then carries on. You've used 23% of your 5-hour limit so far, and it resets at 06:40.", relayed, 'the build notice, sent twice and lost (C6)');
  assert.doesNotMatch("You've used 52% of your 5-hour limit so far, and the limit resets at 11:00. If the build reaches the limit, it waits for the reset, then continues.", relayed);
});

test('runner: a call that dies without an answer (killed, a power cut) is never recorded as a turn; --resume says the same words again', () => {
  const s = setup([{ reply: 'What are you bringing?', session: 's3' }, { crash: true }, { reply: 'All set.', session: 's3' }]);
  const first = s.run();
  assert.equal(first.status, 2, first.stdout + first.stderr);
  assert.match(first.stdout, /STOPPED: A call ended without an answer/);
  assert.equal(s.ledger().cases.t1.turns.length, 1);
  const again = s.run('--resume');
  assert.equal(again.status, 0, again.stdout + again.stderr);
  assert.deepEqual(s.ledger().cases.t1.turns.map((t) => t.reply), ['What are you bringing?', 'All set.']);
});

test('runner: something reading the record all the time never stops a run (on Windows a file in use can\'t be replaced)', async () => {
  const s = setup([{ reply: 'What are you bringing?', session: 's4' }, { reply: 'All set.', session: 's4' }]);
  const file = join(s.root, 'out', 'r1', 'run.json');
  const readers = [1, 2, 3].map(() => spawn('node', ['-e', `const fs=require('fs');const e=Date.now()+50000;while(Date.now()<e){try{fs.readFileSync(${JSON.stringify(file)})}catch{}}`], { stdio: 'ignore' }));
  try {
    const r = s.run();
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.equal(s.ledger().cases.t1.turns.length, 2);
  } finally { for (const k of readers) k.kill(); }
});
