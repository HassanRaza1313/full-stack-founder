// The writing standard (references/journey.md, "How to write"): every fixed text the founder reads keeps it. Short
// sentences (ASD-STE100 lengths), simple words, nothing figurative, active voice. Marketing copy is out of scope.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { plugin, script } from './helpers.mjs';
import { check } from '../plugin/scripts/voice.mjs';

const read = (...p) => readFileSync(join(...p), 'utf8');
const clean = (problems) => problems.map((p) => `${p.where}: ${p.problem} :: ${p.sentence}`);

test('voice.mjs: flags long sentences, complex words, figures and the passive; leaves code, file names and plain text alone', () => {
  const problems = (t) => check(t).map((p) => p.problem);
  assert.match(problems(`Say ${'one '.repeat(19)}word.`)[0], /21 words: at most 20/);
  assert.equal(problems(`It ${'is '.repeat(23)}fine.`).length, 0, '25 words in a description is fine');
  assert.match(problems('We utilize the tests.')[0], /"utilize": say "use"/);
  assert.match(problems('This point earns its keep.')[0], /figurative/);
  assert.match(problems('A dial worth turning.')[0], /figurative/);
  assert.match(problems('The file was written by the agent.')[0], /passive/);
  assert.deepEqual(problems('Read `journey.md` first. Rules are in journey.md. Sign in with magic links. Run `node ratchet.mjs`.'), []);
  assert.deepEqual(problems('Your app is online. Say **verify it** to check it.'), []);
});

test('journey.md states the standard, and keeps it itself', () => {
  const j = read(plugin, 'references', 'journey.md');
  for (const rule of [/\*\*How to write\*\*/, /ASD-STE100/, /at most 20 words in an instruction, 25 in a description/, /\*\*Literal, never figurative\.\*\*/,
    /\*\*Short\.\*\*/, /\*\*Warm and helpful,\*\*/, /Never blame them/, /Not for marketing copy/, /voice\.mjs/]) assert.match(j, rule);
  // The rule's own counter-examples are the only figures allowed.
  const own = check(j.replace(/^- \*\*(Literal, never figurative|Simple sentences)\*\*.*$|^- \*\*(Literal, never figurative\.|Simple sentences)\*\*.*$/gm, ''), 'journey.md').filter((p) => /figurative|say "/.test(p.problem));
  assert.deepEqual(clean(own), []);
});

test('fixed texts the founder reads keep the standard: the guide, tips, skill descriptions and the lines cards say', () => {
  assert.deepEqual(clean(check(read(plugin, '..', 'GUIDE.md'), 'GUIDE.md')), []);
  for (const t of JSON.parse(read(plugin, 'references', 'tips.json')).tips) assert.deepEqual(clean(check(t.tip, `tip ${t.id}`)), []);
  const files = [...readdirSync(join(plugin, 'skills')).map((d) => join(plugin, 'skills', d, 'SKILL.md')).filter(existsSync),
    ...readdirSync(join(plugin, 'references')).filter((f) => f.endsWith('.md')).map((f) => join(plugin, 'references', f)),
    ...readdirSync(join(plugin, 'playbooks')).filter((f) => f.endsWith('.md')).map((f) => join(plugin, 'playbooks', f))];
  const found = [];
  for (const f of files) {
    const name = f.split(/[\\/]/).slice(-2).join('/');
    const text = read(f).replace(/^- \*\*(Literal, never figurative\.|Simple sentences)\*\*.*$/gm, '');
    const description = text.match(/^description:\s*"?(.+?)"?$/m)?.[1] ?? '';
    // Its "Use when…" sentence is for Claude (when to start the skill), not for the founder.
    found.push(...check(description.replace(/\\"/g, '"').replace(/Use when[^.]*\.(?=\s|$)/g, ''), `${name} description`));
    // The lines a card tells the chat to say, word for word (quoted, four words or more).
    for (const [, q] of text.matchAll(/"([^"\n]{12,400})"/g)) if (q.split(/\s+/).length >= 4) found.push(...check(q, name));
    // Nothing figurative anywhere in the rules and cards.
    found.push(...check(text, name).filter((p) => /figurative/.test(p.problem)));
  }
  assert.deepEqual(clean(found), []);
});

test('script messages the founder sees keep the standard: the first-run notice, progress lines, questions, stops', () => {
  const dir = mkdtempSync(join(tmpdir(), 'voice-'));
  const first = JSON.parse(spawnSync('node', [script('build.mjs'), 'first-run', '--dir', dir], { encoding: 'utf8', env: { ...process.env, FOUNDER_STATE_DIR: dir, FOUNDER_CLAUDE: 'node -e 0' } }).stdout);
  assert.deepEqual(clean(check(first.say, 'first-run')), []);
  assert.match(first.say, /ask me anything first/);
  // Every say, recommend, question and stop message in the runners, with their ${…} parts as one word.
  const found = [];
  for (const f of ['build.mjs', 'headless.mjs', 'verify-run.mjs', 'done.mjs']) {
    const src = read(plugin, 'scripts', f);
    for (const m of src.matchAll(/(?:say: |needsYou\(L, |error: |fail\()\s*(['`])((?:\\.|(?!\1)[^\\])*)\1(?:, (['`])((?:\\.|(?!\3)[^\\])*)\3)?/g)) {
      for (const t of [m[2], m[4]].filter(Boolean)) found.push(...check(t.replace(/\$\{(?:[^{}]|\{[^}]*\})*\}/g, 'X').replace(/\\n/g, '\n').replace(/\\'/g, "'"), f));
    }
  }
  assert.deepEqual(clean(found), []);
  // A stop says the work is safe and how to go on.
  assert.match(read(plugin, 'scripts', 'headless.mjs'), /Your work is saved\. Say "resume"/);
  assert.match(read(plugin, 'scripts', 'build.mjs'), /still fails its checks after two agents tried it\. Everything else is saved\./);
});

test('a verdict that breaks the standard fails its lint', () => {
  const f = join(mkdtempSync(join(tmpdir(), 'verdict-')), 'verdict.md');
  const good = "---\nstage: checked\nlight: green\ncall: build it\ndate: 2026-12-01\n---\n# Pitch\n\n**The call:** Build it.\n\n**What's promising**\n\nPeople pay for this now.\n\n**What's risky**\n\nTwo big rivals.\n\n**Next:** Talk to five buyers. Say: prove pitch market.\n";
  writeFileSync(f, good);
  const lint = () => JSON.parse(spawnSync('node', [script('stage.mjs'), '--lint', f], { encoding: 'utf8' }).stdout).problems;
  assert.deepEqual(lint(), []);
  writeFileSync(f, good.replace('People pay for this now.', 'This idea is the secret sauce that will move the needle.'));
  assert.match(lint().join('\n'), /"secret sauce" is figurative/);
});
