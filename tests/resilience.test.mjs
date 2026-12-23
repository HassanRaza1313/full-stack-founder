// Kept reference shots, carrying on a stopped build, a product with no GitHub repo yet, and stage agents.
// Scripts only; no network or browser.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fakeGitleaks, gitRepo, json, plugin, sandbox, script } from './helpers.mjs';
import { BLANK, cached } from '../plugin/scripts/moodboard.mjs';

const read = (p) => readFileSync(join(plugin, p), 'utf8');

test('moodboard: a kept shot is reused for 30 days; a blank or old one is shot again', () => {
  const dir = mkdtempSync(join(tmpdir(), 'looks-'));
  const url = 'https://linear.app';
  const file = join(dir, 'https-linear-app-1440x900.png');
  assert.equal(cached(url, dir), null, 'nothing kept yet');
  writeFileSync(file, Buffer.alloc(BLANK + 1));
  assert.equal(cached(url, dir), file);
  const old = new Date(Date.now() - 31 * 24 * 3600 * 1000);
  utimesSync(file, old, old);
  assert.equal(cached(url, dir), null, 'older than 30 days');
  writeFileSync(file, Buffer.alloc(100));
  assert.equal(cached(url, dir), null, 'a blank page');
});

test('a stopped build: older cards are sent to the runner; the done check reads a ledger saved with a byte-order mark', () => {
  const s = sandbox();
  const repo = gitRepo(join(s.root, 'app'), { 'product/STATE.md': 'stage: building\n' });
  assert.equal(json(s.run('done.mjs', ['build', '--next', '--dir', repo])).step, 'runner');
  const b = join(repo, '.artifacts', 'build');
  mkdirSync(b, { recursive: true });
  writeFileSync(join(b, 'run.json'), '﻿{"phase":"done","suites":{}}'); // Windows PowerShell saves one
  const what = json(s.run('done.mjs', ['build', '--dir', repo])).missing?.map((m) => m.what).join('\n') ?? '';
  assert.doesNotMatch(what, /runner finished/);
});

test('setup-product --no-repo, then --publish: on this computer first, a private repo when asked', () => {
  const issue = { repo: 'tester/ws', number: 1, title: 'Live Scores', body: '<!-- studio\nslug: live-scores\n-->\n', labels: [{ name: 'type:idea' }], state: 'OPEN', updatedAt: new Date().toISOString() };
  const s = sandbox({ issues: [issue] }); fakeGitleaks(s);
  const idea = join(s.ws, 'ideas', 'live-scores');
  mkdirSync(join(idea, '04-product'), { recursive: true });
  writeFileSync(join(idea, '04-product', 'architecture.md'), '---\nstack: custom\n---\n# How Live Scores is built\nGo and Postgres.\n');
  const env = { ...s.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' };
  const setup = (...extra) => spawnSync('node', [script('setup-product.mjs'), '--slug', 'live-scores', '--name', 'Live Scores', ...extra], { env, encoding: 'utf8', cwd: s.root });

  const first = setup('--no-repo');
  assert.equal(first.status, 0, first.stderr + first.stdout);
  assert.match(first.stdout, /on this computer only/);
  assert.deepEqual(s.gh().repos, {}, 'no repo yet');
  assert.ok(existsSync(join(s.products, 'live-scores', 'product', 'discovery', '04-product', 'architecture.md')), 'the research is in the product');
  assert.ok(existsSync(join(idea, '04-product', 'architecture.md')), 'and still backed up in the workspace');
  let body = s.gh().issues[0].body;
  assert.match(body, /^local: live-scores$/m);
  assert.match(body, /^knowledge: repo$/m);
  assert.doesNotMatch(body, /^repo:/m);
  const out = json(s.run('brief.mjs', []));
  const brief = out.products?.find((p) => p.name === 'Live Scores');
  assert.ok(brief, JSON.stringify(out).slice(0, 600));
  assert.equal(brief.source, 'this computer (not on GitHub yet)');
  const state = () => readFileSync(join(s.products, 'live-scores', 'product', 'STATE.md'), 'utf8');
  assert.match(state(), /^links: repo not on GitHub yet ·/m, 'no link to a repo that doesn\'t exist');
  assert.doesNotMatch(state(), /github\.com/);

  const second = setup('--publish');
  assert.equal(second.status, 0, second.stderr + second.stdout);
  assert.equal(s.gh().repos['tester/live-scores'].visibility, 'PRIVATE');
  assert.match(state(), /^links: repo https:\/\/github\.com\/tester\/live-scores ·/m, 'the link once the repo exists');
  body = s.gh().issues[0].body;
  assert.match(body, /^repo: tester\/live-scores$/m);
  assert.doesNotMatch(body, /^local:/m);
  assert.ok(existsSync(join(idea, 'MOVED.md')) && !existsSync(join(idea, '04-product')), 'the workspace copy gives way to a pointer');
  assert.notEqual(setup('--publish').status, 0, 'publishing twice is refused');
});

test('the cards: carry on a stopped build, warn before it, stage agents, no repo yet, the monthly site check', () => {
  assert.match(read('skills/build/SKILL.md'), /build\.mjs" next/);
  assert.match(read('skills/build/SKILL.md'), /first-run --dir \.`: show its `say`/); // the warning itself: runner.test.mjs
  assert.match(read('skills/resume/SKILL.md'), /run\.json/);
  const stage = read('agents/stage.md');
  assert.match(stage, /^tools:.*\bAgent\b/m);
  assert.match(stage, /NO-AGENTS/);
  assert.match(stage, /NEEDS YOU:/);
  assert.match(read('references/journey.md'), /Long stretches go to a stage agent/);
  for (const p of ['idea-to-launch', 'feature']) assert.match(read(`playbooks/${p}.md`), /`stage` agent/);
  assert.match(read('skills/setup-product/SKILL.md'), /--no-repo/);
  assert.match(read('skills/setup-product/SKILL.md'), /--publish/);
  assert.match(read('skills/ceo/SKILL.md'), /back it up to GitHub/);
  assert.match(readFileSync(join(plugin, '..', '.github', 'workflows', 'upstream.yml'), 'utf8'), /moodboard\.mjs check-sites/);
});

test('a new build with the last one\'s folder open in another program: a plain sentence, not a crash, and it works once closed', { skip: process.platform !== 'win32' && 'only Windows refuses to move an open folder' }, async () => {
  const { spawn, spawnSync } = await import('node:child_process');
  const { gitRepo, sandbox, script } = await import('./helpers.mjs');
  const s = sandbox();
  const repo = gitRepo(join(s.root, 'open-app'), { 'package.json': '{"name":"open-app","scripts":{"test":"node -e 0"}}', 'spec.md': '# Spec\n' });
  const b = join(repo, '.artifacts', 'build'); mkdirSync(b, { recursive: true });
  writeFileSync(join(b, 'run.json'), JSON.stringify({ phase: 'done', finished: '2026-12-01T10:00:00.000Z', suites: {} }));
  const next = () => { const r = spawnSync('node', [script('build.mjs'), 'next', '--dir', repo, '--no-push', '--spec', 'spec.md'], { encoding: 'utf8', env: s.env }); return r.stdout + r.stderr; };
  const holder = spawn('node', ['-e', 'console.log("in");setInterval(()=>{},1000)'], { cwd: b, stdio: ['ignore', 'pipe', 'ignore'] });
  await new Promise((r) => holder.stdout.once('data', r));
  const gone = new Promise((r) => holder.once('exit', r));
  try {
    const out = next();
    assert.match(out, /another program has something in it open/);
    assert.doesNotMatch(out, /at renameSync|node:fs/);
    assert.ok(existsSync(join(b, 'run.json')), 'the last build is still there');
  } finally { holder.kill(); await gone; }
  next();
  assert.ok(existsSync(join(repo, '.artifacts', 'build-2026-12-01-10-00-00')), 'moved aside once nothing holds it');
});
