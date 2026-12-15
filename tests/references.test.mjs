// Every flow's references resolve: files, scripts, commands, playbooks, agents and skills; skill frontmatter is valid.
// Plus the plain-language rules every flow follows are in place.
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { test } from 'node:test';
import { plugin } from './helpers.mjs';

const files = [];
const walk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (f.endsWith('.md')) files.push(p); } };
['skills', 'playbooks', 'references', 'agents'].forEach((d) => walk(join(plugin, d)));
const skills = new Set(readdirSync(join(plugin, 'skills')));
const playbooks = new Set(readdirSync(join(plugin, 'playbooks')).map((f) => f.replace('.md', '')));
const vendored = new Set();
const vwalk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) { if (existsSync(join(p, 'SKILL.md'))) vendored.add(f); vwalk(p); } } };
vwalk(join(plugin, 'vendor'));
const external = new Set(['schedule', 'impeccable']); // a Claude Code skill, and a plugin /founder:setup installs
const coming = new Set(['graduate', 'deploy']); // marked as coming in the docs

test('references resolve', () => {
  const issues = [];
  for (const f of files) {
    const s = readFileSync(f, 'utf8'); const rel = relative(plugin, f);
    for (const m of s.matchAll(/\$\{CLAUDE_PLUGIN_ROOT\}\/([\w./-]+)/g)) { const p = m[1].replace(/[.,)]+$/, ''); if (!existsSync(join(plugin, p))) issues.push(`${rel}: missing file ${p}`); }
    for (const m of s.matchAll(/\/founder:([a-z-]+)/g)) if (!skills.has(m[1]) && !coming.has(m[1])) issues.push(`${rel}: unknown command /founder:${m[1]}`);
    for (const m of s.matchAll(/\/founder:run ([a-z-]+)/g)) if (!playbooks.has(m[1]) && !['list', 'status'].includes(m[1])) issues.push(`${rel}: unknown playbook ${m[1]}`);
    for (const m of s.matchAll(/playbook `([a-z-]+)`/g)) if (!playbooks.has(m[1])) issues.push(`${rel}: unknown playbook ${m[1]}`);
    for (const m of s.matchAll(/scripts\/([\w-]+\.mjs)/g)) if (!existsSync(join(plugin, 'scripts', m[1]))) issues.push(`${rel}: missing script ${m[1]}`);
    for (const m of s.matchAll(/`([a-z0-9-]+)` skill/g)) if (!vendored.has(m[1]) && !skills.has(m[1]) && !external.has(m[1])) issues.push(`${rel}: skill not pinned: ${m[1]}`);
    for (const m of s.matchAll(/`(scout|researcher|analyst|builder|architect|[a-z]+-agent)`(?= (subagent|agent))/g)) if (!existsSync(join(plugin, 'agents', `${m[1]}.md`))) issues.push(`${rel}: unknown agent ${m[1]}`);
  }
  assert.deepEqual(issues, []);
});

test('skill frontmatter: name matches the folder, description present and short enough', () => {
  const issues = [];
  for (const d of skills) {
    const s = readFileSync(join(plugin, 'skills', d, 'SKILL.md'), 'utf8').replace(/\r\n/g, '\n');
    const fm = s.match(/^---\n([\s\S]*?)\n---/)?.[1];
    if (!fm) { issues.push(`${d}: no frontmatter`); continue; }
    if (fm.match(/^name: (.*)$/m)?.[1].trim() !== d) issues.push(`${d}: name differs from folder`);
    const desc = fm.match(/^description: (.*)$/m)?.[1] ?? '';
    if (!desc || desc.length > 1024) issues.push(`${d}: description ${desc.length} chars`);
  }
  assert.deepEqual(issues, []);
});

test('plain language: the shared rules and the onboarding flow keep it simple', () => {
  const journey = readFileSync(join(plugin, 'references', 'journey.md'), 'utf8');
  for (const rule of ['**Speak plainly.**', '**Defaults over questions.**', '**One question at a time,**', '**Plain words**', 'Next step as words they can say back']) assert.ok(journey.includes(rule), rule);
  // C8-C14: paths in backticks mid-reply (`docs/threat-model.md`, screenshots). Name the thing, or link it by name.
  assert.match(journey, /name the thing instead \("the security notes", not `docs\/threat-model\.md`\)/i);
  const adopt = readFileSync(join(plugin, 'skills', 'adopt', 'SKILL.md'), 'utf8');
  for (const part of ['Your idea, as it stands', 'Scale the review to the idea', 'Set up on this computer', 'tests pass']) assert.ok(adopt.includes(part), part);
  assert.ok(readFileSync(join(plugin, 'skills', 'capture', 'SKILL.md'), 'utf8').includes('inputs, not decisions'));
});

test('no flow hard-codes the template stack without a fallback', () => {
  const offenders = [];
  for (const d of ['verify', 'design', 'legal', 'market', 'release', 'support']) {
    const s = readFileSync(join(plugin, 'skills', d, 'SKILL.md'), 'utf8');
    for (const bad of ['`pnpm check`', '**`pnpm audit`', 'packages/shared/src/tokens.ts', 'apps/web/public/', '`app/help`', '`app/changelog`', 'packages/shared/src/env.ts', '`scripts/demo-walkthrough.mjs`']) if (s.includes(bad)) offenders.push(`${d}: ${bad}`);
  }
  assert.deepEqual(offenders, []);
});

test('every agent lists its own tools, so no helper inherits the user\'s connectors', () => {
  const missing = [];
  for (const f of readdirSync(join(plugin, 'agents'))) {
    const fm = readFileSync(join(plugin, 'agents', f), 'utf8').split('---')[1] ?? '';
    const tools = fm.match(/^tools:\s*(.+)$/m)?.[1];
    if (!tools) { missing.push(`${f}: no tools line`); continue; }
    for (const t of tools.split(',').map((x) => x.trim())) if (t.startsWith('mcp__') && !t.startsWith('mcp__context7__')) missing.push(`${f}: ${t}`);
  }
  assert.deepEqual(missing, []);
});

test('check and prove: the plain verdict, both sides, the expert skills, and one chat for the journey', () => {
  const read = (p) => readFileSync(join(plugin, p), 'utf8');
  const verdict = read('references/verdict.md');
  for (const rule of ['**About 250 words, never over 300,**', '**No codes or shorthand:**', '**Both sides, weighed.**', '🟢', '🟡', '🔴']) assert.ok(verdict.includes(rule), rule);
  const check = read('skills/check/SKILL.md');
  for (const s of ['startup-design', 'case-for.md', 'case-against.md', 'verdict.md', 'stage.mjs']) assert.ok(check.includes(s), `check: ${s}`);
  assert.ok(!/in a new chat/i.test(check), 'check never sends the founder to a new chat');
  const prove = read('skills/prove/SKILL.md');
  for (const s of ['startup-design', 'skills/board/SKILL.md', 'simulated', 'verdict.md', 'stage.mjs']) assert.ok(prove.includes(s), `prove: ${s}`);
  assert.ok(!/in a new chat/i.test(prove), 'prove never sends the founder to a new chat');
  assert.doesNotMatch(read('playbooks/validate.md') + read('playbooks/idea-to-launch.md'), /--quick|--frame/);
});

test('no flow points at a mode that no longer exists', () => {
  const offenders = files.filter((f) => /discover[^\n]{0,40}--(quick|frame)|discover <(slug|idea)>/.test(readFileSync(f, 'utf8'))).map((f) => relative(plugin, f));
  assert.deepEqual(offenders, []);
});

test('capture: what are you bringing first, intent not facts, "not sure" welcome, short, then check and adopt build on it', () => {
  const read = (p) => readFileSync(join(plugin, p), 'utf8');
  const c = read('skills/capture/SKILL.md');
  for (const s of ['You can bring any mix of these', 'What are you bringing? Or just tell me about it.', '**The idea itself**', '**Notes or documents:**', '**Code:**', 'One question per message', 'once **per source**', 'only in their head', 'skills/adopt/SKILL.md', 'trialDir', 'Gate', '**What we ask about: intent, never facts.**', '"Not sure" is always a good answer', 'up to 3 questions', '6 at most', 'at most 2 rounds and 8 questions', 'grilling', 'plan-vs-code.md', '"that\'s enough"', 'Is this right?']) assert.ok(c.includes(s), `capture: ${s}`);
  // Flow case C1/C3: the first message offers at most 3 kinds of thing (the founder's rule), and questions come one at a time.
  assert.equal((c.split('## 1 ·')[1].split('## 2 ·')[0].match(/^> - \*\*/gm) ?? []).length, 3, 'at most 3 options in the first message');
  assert.ok(!/in one message/.test(c), 'never several questions in one message');
  assert.ok(read('skills/check/SKILL.md').includes('skills/capture/SKILL.md'), 'check runs capture');
  const adopt = read('skills/adopt/SKILL.md');
  for (const s of ['skills/capture/SKILL.md', '/founder:check', 'your-call']) assert.ok(adopt.includes(s), `adopt: ${s}`);
  for (const f of ['skills/check/SKILL.md', 'skills/prove/SKILL.md', 'references/verdict.md']) assert.match(read(f), /[Bb]uild it anyway/, f);
});

test('skill headers parse: a description with ": " in it is quoted', () => {
  const bad = readdirSync(join(plugin, 'skills')).filter((d) => {
    const m = readFileSync(join(plugin, 'skills', d, 'SKILL.md'), 'utf8').match(/^description: (.*?)\r?$/m);
    return m && !/^["'>|]/.test(m[1]) && /: /.test(m[1]);
  });
  assert.deepEqual(bad, []);
});

test('one front door: welcome asks what you bring, setup happens just in time and only for the next step', () => {
  const read = (p) => readFileSync(join(plugin, p), 'utf8');
  const ceo = read('skills/ceo/SKILL.md');
  assert.ok(ceo.includes('## Welcome (first run, or anything new)'));
  assert.ok(ceo.includes('Never ask them to choose between "a new idea" and "adopting"'));
  assert.doesNotMatch(ceo, /\| Code they already have[^\n]*\/founder:adopt/, 'code goes through check, not a separate journey');
  assert.ok(read('references/journey.md').includes('**Gate: setup just in time.**'));
  const setup = read('skills/setup/SKILL.md');
  for (const s of ['**Which stage.**', 'Never set up a later stage', 'go straight back to what they were doing', 'Never ask for passwords']) assert.ok(setup.includes(s), s);
  const req = JSON.parse(read('requirements.json'));
  const ideas = req.items.filter((i) => i.stage === 'ideas').map((i) => i.id);
  for (const id of ['pnpm', 'python']) assert.ok(!ideas.includes(id), `${id} isn't needed to save an idea`);
});

test('the / menu shows only the seven front-door commands; everything else is reached in plain words', () => {

  const dir = join(plugin, 'skills');
  const visible = readdirSync(dir).filter((s) => !/^user-invocable:\s*false\s*$/m.test(readFileSync(join(dir, s, 'SKILL.md'), 'utf8').split(/^---$/m)[1]));
  assert.deepEqual(visible.sort(), ['ask', 'build', 'ceo', 'check', 'pause', 'prove', 'resume']);
});

test('check-back (flow case C17): a really unclear request is confirmed before acting; a clear one never is', () => {
  const ceo = readFileSync(join(plugin, 'skills', 'ceo', 'SKILL.md'), 'utf8');
  assert.match(ceo, /\*\*Really unclear\*\*[^\n]*what you understood and what you'd do, and wait for a yes before doing anything/);
  assert.match(ceo, /A clear request, however casual[^\n]*gets no check-back/);
  assert.match(readFileSync(join(plugin, 'references', 'journey.md'), 'utf8'), /check back only when it's really unclear/);
});
