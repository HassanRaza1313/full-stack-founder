// The 0.10 rethink: the plan, the money check, references-first design, proof per ticket, security scans, the first
// deploy, the brand kit, the content library and the department lines. Scripts only; no network, browser or Docker.
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { gitRepo, json, plugin, sandbox, script } from './helpers.mjs';
import { fromText, moneyCheck } from '../plugin/scripts/money.mjs';
import { meetsNode, neededNames, presentIn } from '../plugin/scripts/deploy.mjs';
import { FAMILIES, render } from '../plugin/scripts/specimens.mjs';

const product = (s, name, files = {}) => gitRepo(join(s.root, name), { 'product/services.json': '{"commands":{"test":"node --test"}}', 'product/STATE.md': 'stage: building\nnext: say: verify it\n\n## Where I left off\n\n- **Done:** x\n', ...files });
const write = (root, files) => { for (const [f, body] of Object.entries(files)) { mkdirSync(join(root, f, '..'), { recursive: true }); writeFileSync(join(root, f), body); } };

test('money check: pays, thin or does not pay, from the synthesis block', () => {
  assert.equal(moneyCheck({ price: 20, reachable: 40000, conversion: [1, 3], costToServe: 4, fixedMonthly: 3000 }).result, 'pays');
  assert.equal(moneyCheck({ price: 20, reachable: 10000, conversion: [1, 3], costToServe: 4, fixedMonthly: 3000 }).result, 'thin');
  assert.equal(moneyCheck({ price: 5, reachable: 40000, costToServe: 6 }).result, 'does not pay');
  assert.equal(moneyCheck({ price: 240, per: 'year', reachable: 1000, conversion: [10, 10] }).monthlyPrice, 20);
  assert.throws(() => moneyCheck({ price: 0, reachable: 10 }), /price/);
  const block = '# Synthesis\n\n```json money\n{"price": 30, "reachable": 5000, "conversion": [2, 4], "costToServe": 3, "fixedMonthly": 500, "sources": ["competitors.md"]}\n```\n';
  assert.equal(fromText(block).price, 30);
  assert.throws(() => fromText('no block'), /json money/);
  const s = sandbox();
  write(s.root, { 'syn.md': block });
  const r = json(s.run('money.mjs', ['--from', join(s.root, 'syn.md'), '--out', join(s.root, 'money-check.md')]));
  assert.equal(r.result, 'pays');
  assert.match(readFileSync(join(s.root, 'money-check.md'), 'utf8'), /^result: pays$/m);
});

test('done.mjs plan: the headings, two pages, and the founder\'s yes', () => {
  const s = sandbox();
  const idea = join(s.root, 'idea');
  mkdirSync(idea, { recursive: true });
  const run = () => json(s.run('done.mjs', ['plan', '--dir', idea]));
  assert.ok(run().missing.some((m) => /plan was written/.test(m.what)));
  const heads = ["Who it's for", 'The problem and the promise', 'Why it wins', 'The first version', 'Price and the money', 'Risks', 'Still untested', 'Changed from your idea'];
  const plan = (approved) => `---\ntopic: plan\napproved: ${approved}\n---\n\n# X: the plan\n\n${heads.map((h) => `## ${h}\nA line.\n`).join('\n')}`;
  writeFileSync(join(idea, 'plan.md'), plan(''));
  assert.deepEqual(run().missing.map((m) => m.what), ['the founder approved the plan (approved: <date>)']);
  writeFileSync(join(idea, 'plan.md'), plan('2026-12-06').replace('## Risks\n', ''));
  assert.ok(run().missing.some((m) => /"## Risks"/.test(m.what)));
  writeFileSync(join(idea, 'plan.md'), plan('2026-12-06'));
  assert.equal(run().ok, true);
});

test('done.mjs build: plan review, threat model, key flows and proof for every ticket', () => {
  const s = sandbox();
  const repo = product(s, 'shop');
  write(repo, { '.artifacts/build/context.md': 'x', '.artifacts/build/tickets/2.md': 'x', '.artifacts/build/tickets/3.md': 'x', '.artifacts/build/review.md': 'x' });
  const run = () => json(s.run('done.mjs', ['build', '--dir', repo]));
  const what = run().missing.map((m) => m.what).join('\n');
  for (const w of [/plan review/, /threat model/, /verification skill exists/, /build runner finished/]) assert.match(what, w);
  assert.equal(json(s.run('verify-skill.mjs', ['--dir', repo])).written, true);
  assert.match(run().missing.map((m) => m.what).join('\n'), /key flows/);
  const skill = join(repo, '.claude', 'skills', 'verify-app', 'SKILL.md');
  writeFileSync(skill, readFileSync(skill, 'utf8').replace(/^- \(to fill\).*$/m, '- Plan a week: / → Start → seven dinners'));
  // An agent's PASS file counts for nothing; only the runner's ledger does.
  write(repo, { '.artifacts/build/plan-review.md': 'x', 'docs/threat-model.md': 'x', '.artifacts/build/evidence/2.md': 'status: PASS\n', '.artifacts/build/run.json': JSON.stringify({ phase: 'tickets' }) });
  assert.deepEqual(run().missing.map((m) => m.what).filter((w) => !/committed/.test(w)), ['the build runner finished (.artifacts/build/run.json says done; it says tickets)']);
  write(repo, { '.artifacts/build/run.json': JSON.stringify({ phase: 'done', suites: { test: { ok: true } } }) });
  assert.deepEqual(run().missing.map((m) => m.what).filter((w) => !/committed/.test(w)), []);
  assert.equal(json(s.run('verify-skill.mjs', ['--dir', repo])).written, false, 'a filled-in skill is never overwritten without --force');
});

test('state.mjs: one line per department under "## Departments", replaced in place', () => {
  const s = sandbox();
  const repo = product(s, 'shop');
  s.run('state.mjs', ['set', 'design=Calm, 4 screens', 'next=say: build it', '--dir', repo]);
  s.run('state.mjs', ['set', 'security=P1 0', '--dir', repo]);
  s.run('state.mjs', ['set', 'design=Calm, 5 screens', '--dir', repo]);
  const md = readFileSync(join(repo, 'product', 'STATE.md'), 'utf8');
  assert.match(md, /^next: say: build it$/m);
  assert.equal(md.match(/- \*\*Design:\*\*/g).length, 1);
  assert.match(md, /## Departments\n\n- \*\*Design:\*\* Calm, 5 screens\n- \*\*Security:\*\* P1 0\n/);
  assert.ok(md.indexOf('## Departments') < md.indexOf('## Where I left off'));
});

test('state.mjs: brand and content each update their own part of the Growth line', () => {
  const s = sandbox();
  const repo = product(s, 'shop');
  s.run('state.mjs', ['set', 'growth=brand kit — · content 0 · leads 0', '--dir', repo]);
  s.run('state.mjs', ['set', 'growth=brand kit 2026-12-07 · colours, type', '--dir', repo]);
  s.run('state.mjs', ['set', 'growth=content 1 drafts · 0 posted', '--dir', repo]);
  const md = readFileSync(join(repo, 'product', 'STATE.md'), 'utf8');
  assert.match(md, /- \*\*Growth:\*\* brand kit 2026-12-07 · colours, type · content 1 drafts · 0 posted · leads 0\n/);
});

test('deploy.mjs: production settings by name only, never values', () => {
  const names = neededNames('APP_URL=http://localhost:3000\nNEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1\n# comment\nSENTRY_DSN=\nRESEND_API_KEY= # founder:email\n');
  assert.deepEqual(names, ['NEXT_PUBLIC_SUPABASE_URL', 'SENTRY_DSN', 'RESEND_API_KEY']);
  assert.deepEqual(presentIn(' name               value      environments\n SENTRY_DSN         Encrypted  Production\n', names), ['SENTRY_DSN']);
  assert.deepEqual(presentIn('[{"name":"RESEND_API_KEY","type":"secret_text"}]', names), ['RESEND_API_KEY']);
  const s = sandbox();
  assert.match(s.run('deploy.mjs', ['smoke']).stderr + s.run('deploy.mjs', ['smoke']).stdout, /Usage/);
});

test('deploy.mjs: Node.js too old for the host\'s tool is caught before the sign-in (C15: Cloudflare\'s tool needed 22.19, the computer had 22.15)', () => {
  assert.equal(meetsNode('>=22.19.0', '22.15.0'), false);
  assert.equal(meetsNode('>=22.19.0', 'v22.24.1'), true);
  assert.equal(meetsNode('^20.19.0 || >=22.12.0', '20.20.0'), true);
  assert.equal(meetsNode('^20.19.0 || >=22.12.0', '21.0.0'), false);
  assert.equal(meetsNode('', '18.0.0'), true, 'no stated need: fine');
  const s = sandbox();
  const repo = join(s.products, 'site');
  mkdirSync(join(repo, 'node_modules', 'wrangler'), { recursive: true });
  writeFileSync(join(repo, 'package.json'), JSON.stringify({ devDependencies: { wrangler: '4' } }));
  writeFileSync(join(repo, 'node_modules', 'wrangler', 'package.json'), JSON.stringify({ engines: { node: '>=99.0.0' } }));
  const out = JSON.parse(s.run('deploy.mjs', ['check', '--dir', repo, '--host', 'cloudflare']).stdout);
  assert.equal(out.node.ok, false);
  assert.match(out.tools.wrangler, /Node\.js .* too old/);
});

test('pipeline.mjs rows: every lead for the founder\'s Sheet, status first', () => {
  const s = sandbox();
  const file = join(s.root, 'Sales', 'pipeline.csv');
  write(s.root, { 'leads.csv': 'name,company,email\nAna,Acme,ana@acme.test\nBo,Beta,bo@beta.test\n' });
  s.run('pipeline.mjs', ['import', join(s.root, 'leads.csv'), '--file', file]);
  const r = json(s.run('pipeline.mjs', ['rows', '--file', file]));
  assert.deepEqual(r.values[0].slice(0, 5), ['status', 'next_date', 'tier', 'score', 'name']);
  assert.equal(r.values.length, 3);
  assert.match(r.range, /^Leads!A1:L3$/);
});

test('content.mjs: a piece goes in as a draft, moves to posted, and the list counts it', () => {
  const s = sandbox();
  const repo = product(s, 'shop', { 'marketing/post/launch.md': 'We launched.\n' });
  assert.match(s.run('content.mjs', ['add', '--channel', 'fax', '--dir', repo]).stderr, /Usage/);
  const added = json(s.run('content.mjs', ['add', '--channel', 'linkedin', '--title', 'Launch', '--copy', join(repo, 'marketing/post/launch.md'), '--dir', repo])).added;
  assert.equal(added.status, 'draft');
  assert.equal(added.copy, 'marketing/post/launch.md');
  json(s.run('content.mjs', ['status', added.id, 'posted', '--url', 'https://example.test/p/1', '--dir', repo]));
  const list = json(s.run('content.mjs', ['list', '--dir', repo]));
  assert.deepEqual(list.byStatus, { draft: 0, approved: 0, posted: 1 });
  assert.ok(existsSync(join(repo, 'product', 'marketing', 'library.json')));
});

test('specimens: eight families of our own, each with the product\'s name, escaped', () => {
  assert.equal(Object.keys(FAMILIES).length, 8);
  for (const k of Object.keys(FAMILIES)) {
    const html = render(k, 'Tom & <Jerry>');
    assert.match(html, /Tom &amp; &lt;Jerry&gt;/);
    assert.ok(!html.includes('<Jerry>'));
  }
});

test('looks: eight families, five live sites each, every one with why and differs; ours fill after the founder links', async () => {
  const looks = JSON.parse(readFileSync(join(plugin, 'references', 'looks.json'), 'utf8'));
  delete looks.$comment;
  assert.deepEqual(Object.keys(looks).sort(), Object.keys(FAMILIES).sort());
  for (const [k, list] of Object.entries(looks)) {
    assert.equal(list.length, 5, k);
    for (const r of list) { assert.match(r.url, /^https:\/\//); assert.ok(r.title && r.why && r.differs, `${k}: ${r.url}`); }
    assert.equal(new Set(list.map((r) => new URL(r.url).hostname)).size, 5, `${k}: one per site`);
    // Sites that turn away GitHub's machines make the monthly site check fail every month.
    for (const r of list) assert.doesNotMatch(r.url, /raycast\.com/, `${k}: ${r.url} doesn't load on GitHub's machines`);
  }
  const { pick } = await import('../plugin/scripts/moodboard.mjs');
  const { show, spare } = pick([{ url: 'https://www.mine.com/' }, { url: 'https://linear.app/about' }], looks['dark-product']);
  assert.deepEqual(show.map((r) => new URL(r.url).hostname), ['www.mine.com', 'linear.app', show[2] && new URL(show[2].url).hostname]);
  assert.equal(show.length + spare.length, 6);
  assert.ok(existsSync(join(plugin, 'assets', 'families.png')));
});

test('brand kit: colours with codes and type roles, read from the brand files as people write them', async () => {
  const { colours, fonts } = await import('../plugin/scripts/brandkit.mjs');
  assert.deepEqual(colours('- **Primary** #1f6feb: buttons and links\n| Ink | #111 | text |\nno colour here'), [
    { name: 'Primary', hex: '#1f6feb', use: 'buttons and links' }, { name: 'Ink', hex: '#111', use: 'text' }]);
  assert.deepEqual(fonts('Display: Fraunces\n- **Body** — Inter, 16px\nA note about Inter.'), [{ role: 'Display', font: 'Fraunces' }, { role: 'Body', font: 'Inter' }]);
});

test('brand kit: only the pick, other spellings of type, and a readable title colour', async () => {
  const { colours, fonts, inkOf } = await import('../plugin/scripts/brandkit.mjs');
  const md = '---\nsummary: accent #0b5e4f\n---\n| bg | #f3f5f4 | page |\n| ink | #17201d | text |\n\n## Options considered\n| accent | #1d4f7c | links |\n';
  assert.deepEqual(colours(md).map((c) => c.hex), ['#f3f5f4', '#17201d']);
  assert.equal(inkOf(colours(md)), '#17201d');
  assert.deepEqual(fonts('Headings: **Inter**\n| Body | Source Sans 3 |\nTitles font: Fraunces, 32px\n## Options\nBody: Lora').map((f) => f.font), ['Inter', 'Source Sans 3', 'Fraunces']);
});

test('the key flows go in by script, since files under .claude/ cannot be edited', async () => {
  const { mkdtempSync, writeFileSync: w, readFileSync: r } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { spawnSync } = await import('node:child_process');
  const d = mkdtempSync(join(tmpdir(), 'flows-'));
  const run = (...a) => spawnSync(process.execPath, [join(plugin, 'scripts', 'verify-skill.mjs'), '--dir', d, ...a], { encoding: 'utf8' });
  run();
  w(join(d, 'f.md'), '- add: / → type the rota → the plan shows\n');
  assert.equal(run('--flows', 'f.md').status, 0);
  w(join(d, 'f.md'), '- add: / → type the rota → the plan shows\n- print: /plan → print → one page\n');
  run('--flows', 'f.md');
  const skill = r(join(d, '.claude', 'skills', 'verify-app', 'SKILL.md'), 'utf8');
  assert.doesNotMatch(skill, /\(to fill\)/);
  assert.equal((skill.match(/^- (add|print):/gm) ?? []).length, 2);
  // A later build's flows add to these, never replace them.
  w(join(d, 'f.md'), '- delete: /delete-data → confirm → empty form\n');
  run('--flows', 'f.md');
  assert.equal((r(join(d, '.claude', 'skills', 'verify-app', 'SKILL.md'), 'utf8').match(/^- (add|print|delete):/gm) ?? []).length, 3);
});

test('the verification skill names a seed step only when the product has a seed command', async () => {
  const { mkdtempSync, mkdirSync: md, writeFileSync: w, readFileSync: r } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { spawnSync } = await import('node:child_process');
  const skillOf = (commands) => {
    const d = mkdtempSync(join(tmpdir(), 'verify-'));
    md(join(d, 'product'), { recursive: true });
    w(join(d, 'product', 'services.json'), JSON.stringify({ commands }));
    spawnSync(process.execPath, [join(plugin, 'scripts', 'verify-skill.mjs'), '--dir', d], { encoding: 'utf8' });
    return r(join(d, '.claude', 'skills', 'verify-app', 'SKILL.md'), 'utf8');
  };
  const without = skillOf({ dev: 'pnpm dev', url: 'http://localhost:3000', test: 'pnpm test' });
  assert.doesNotMatch(without, /seed/i);
  assert.match(without, /^- Tests: `pnpm test`/m);
  const withSeed = skillOf({ dev: 'pnpm dev', url: 'http://localhost:3000', test: 'pnpm test', seed: 'pnpm db:reset' });
  assert.match(withSeed, /^- Seed data: `pnpm db:reset`$/m);
  assert.match(withSeed, /Leave no test data in the seed\./);
});

test('the new steps are wired in: plan, look and feel, deploy, proof, threat model', () => {
  const read = (p) => readFileSync(join(plugin, p), 'utf8');
  assert.match(read('skills/prove/SKILL.md'), /references\/plan\.md/);
  assert.match(read('skills/check/SKILL.md'), /money\.mjs/);
  assert.match(read('skills/design/SKILL.md'), /`look\.md`/);
  assert.match(read('skills/design/SKILL.md'), /moodboard\.mjs/);
  assert.match(read('skills/spec/SKILL.md'), /threat-model\.md/);
  assert.match(read('skills/build/briefs/ticket.md'), /the runner then re-runs/);
  assert.match(read('skills/release/SKILL.md'), /fresh check/i);
  assert.match(read('skills/deploy/SKILL.md'), /deploy\.mjs" check/);
  assert.match(read('skills/deploy/SKILL.md'), /Never type, read back or print a password, key or token/);
  assert.match(read('skills/ceo/SKILL.md'), /put it online/);
  for (const p of ['architecture', 'spec', 'brand']) assert.match(read(`skills/${p}/SKILL.md`), /plan\.md/, `${p} reads the plan`);
});

test('effects: a short catalog for "make it stand out", one per page, each with a live example, a phone and a still version', () => {
  const { effects } = JSON.parse(readFileSync(join(plugin, 'references', 'effects.json'), 'utf8'));
  assert.ok(effects.length >= 5 && effects.length <= 8, 'a short list to recommend one from');
  for (const e of effects) {
    for (const k of ['key', 'name', 'what', 'fits', 'build', 'phone', 'still']) assert.ok(e[k], `${e.key}: ${k}`);
    assert.match(e.example.url, /^https:\/\//); assert.ok(e.example.title);
    assert.ok(['light', 'medium', 'heavy'].includes(e.weight), e.key);
  }
  assert.equal(new Set(effects.map((e) => e.key)).size, effects.length);
  assert.match(readFileSync(join(plugin, 'scripts', 'moodboard.mjs'), 'utf8'), /looks\.effects = JSON\.parse\(readFileSync\(join\(root, 'references', 'effects\.json'\)/);
  const contract = readFileSync(join(plugin, 'skills', 'design', 'briefs', 'contract.md'), 'utf8');
  assert.match(contract, /"Make it stand out"\*\* \(only then\)[\s\S]*\*\*one\*\* signature effect[\s\S]*2 others[\s\S]*never two on one page/);
});

test('demo loop: a cursor glides to each target before the action, then an MP4 and a snippet with a still for reduced motion', () => {
  const dir = mkdtempSync(join(tmpdir(), 'loop-'));
  const log = join(dir, 'pw.log');
  writeFileSync(join(dir, 'pw.mjs'), [
    "import { appendFileSync, writeFileSync } from 'node:fs';",
    `appendFileSync(${JSON.stringify(log)}, process.argv.slice(2).join(' | ') + '\\n');`,
    "if (process.argv[2] === 'open' && process.argv[3] !== '--browser') process.exit(1); // no Chrome here: Edge is tried next",
  ].join('\n'));
  writeFileSync(join(dir, 'steps.json'), JSON.stringify([['fill', 'e3', 'Lentil soup'], ['press', 'Enter'], ['click', 'e4']]));
  const r = spawnSync('node', [script('demo-walkthrough.mjs'), '--steps', join(dir, 'steps.json'), '--url', 'http://localhost:3000', '--loop', '--out', join(dir, 'rec')],
    { encoding: 'utf8', env: { ...process.env, FOUNDER_PLAYWRIGHT: `node "${join(dir, 'pw.mjs')}"`, FOUNDER_FFMPEG: 'none' } });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const calls = readFileSync(log, 'utf8').trim().split('\n').map((l) => l.split(' | ')[0] + (l.includes('founder-cursor') ? ' (glide)' : ''));
  assert.deepEqual(calls, ['open', 'open', 'resize', 'video-start', 'eval (glide)', 'fill', 'press', 'eval (glide)', 'click', 'screenshot', 'video-stop', 'close']);
  assert.match(readFileSync(log, 'utf8'), /^open \| --browser \| msedge/m);
  assert.match(readFileSync(log, 'utf8'), /^resize \| 1280 \| 800/m);
  assert.match(readFileSync(log, 'utf8'), /^video-start \| [^|]+ \| --size=1280x800/m, 'recorded at full size, not shrunk to 800 wide');
  const html = readFileSync(join(dir, 'rec', 'loop.html'), 'utf8');
  assert.match(html, /<video class="founder-demo" src="loop-1280x800\.webm"[^>]* autoplay muted loop playsinline/);
  assert.match(html, /prefers-reduced-motion: reduce\) \{ \.founder-demo \{ display: none; \} \.founder-demo-still \{ display: block; \}/);
  assert.match(readFileSync(join(plugin, 'skills', 'market', 'SKILL.md'), 'utf8'), /demo-walkthrough\.mjs" --steps [^\n]*`--loop`/);
});
