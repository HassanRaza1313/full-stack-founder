// The deterministic parts of orchestration: the scripts that replace chat turns, and the hooks that run without one.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, utimesSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { gitRepo, json, plugin, sandbox } from './helpers.mjs';
import { cpSync, readdirSync } from 'node:fs';
import { resolveUses, trimText } from '../plugin/scripts/trim-template.mjs';

test('trim-template: markers keep or drop lines and blocks, and leave commands like /founder:build alone', () => {
  const uses = resolveUses(['db', 'payments']);
  assert.deepEqual([...uses].sort(), ['db', 'payments', 'ratelimit'], 'the feedback table needs rate limits');
  assert.ok(!resolveUses(['auth']).has('auth'), 'no database, no sign-in');
  assert.throws(() => resolveUses(['blockchain']), /Unknown part "blockchain"/);
  const text = [
    'a // founder:db',
    'b // founder:email',
    'c // founder:db,!auth',
    '  // founder:payments {',
    'd',
    '  // founder:email {',
    'e',
    '  // founder:}',
    '  // founder:}',
    '{/* founder:!payments { */}',
    'f',
    '{/* founder:} */}',
    '{/* founder:!auth { */}', 'You agree.', '  {/* founder:} */} If you use it for an organisation, you confirm that you may', // Terms lost this (E1, C10)
    '# run /founder:build next',
    'g <!-- founder:analytics -->',
  ].join('\n');
  assert.equal(trimText(text, uses), ['a', 'c', 'd', 'You agree.', '  If you use it for an organisation, you confirm that you may', '# run /founder:build next'].join('\n'));
});

test('trim-template: the whole template, with no parts, leaves no markers and nothing about missing parts', () => {
  const s = sandbox();
  const dir = join(s.root, 'product');
  cpSync(join(plugin, 'templates', 'product'), dir, { recursive: true });
  const out = json(s.run('trim-template.mjs', ['--dir', dir, '--uses', 'none']));
  assert.ok(out.removed.includes('supabase') && out.removed.includes('apps/web/lib/feedback.ts'));
  const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]));
  const all = walk(dir).map((f) => readFileSync(f, 'utf8')).join('\n');
  assert.doesNotMatch(all, /founder:(!?(db|auth|payments|email|analytics|ratelimit|captcha)\b|\})/);
  for (const word of ['Stripe', 'Supabase', 'Turnstile', 'PostHog', 'Upstash', 'Resend', 'FeedbackForm', 'signed in']) {
    // Advice on adding a part later ("add Supabase when…") is allowed; describing it as there isn't.
    const describes = (f) => readFileSync(f, 'utf8').split('\n').some((l) => l.includes(word) && !/\badd (Supabase|it)\b|once there's a database/.test(l));
    const hits = walk(dir).filter((f) => !/STATE\.md$/.test(f) && describes(f));
    assert.deepEqual(hits.map((f) => f.slice(dir.length + 1)), [], `${word} is gone`);
  }
  assert.doesNotMatch(readFileSync(join(dir, 'package.json'), 'utf8'), /"db:/);
  const services = JSON.parse(readFileSync(join(dir, 'product', 'services.json'), 'utf8'));
  assert.deepEqual(services.services, []);
  assert.equal(services.commands.seed, undefined, 'no database, no seed command');
});

const hook = (name, input, env) => spawnSync('node', [join(plugin, 'scripts', 'hooks', name)], { input: JSON.stringify(input), encoding: 'utf8', env });
const product = (s, name, files = {}) => gitRepo(join(s.root, name), { 'product/services.json': '{"commands":{"test":"node --test"}}', 'product/STATE.md': 'stage: spec\nnext: say: design it\ngate: none\n\n## Where I left off\n\n- **Done:** the spec.\n', ...files });

test('issues.mjs: files new findings, turns a duplicate into a comment, in one call', () => {
  const s = sandbox({ issues: [{ repo: 'tester/shop', number: 7, title: '[P2] Checkout button overlaps on phones', state: 'OPEN', labels: [] }] });
  const findings = join(s.root, 'findings.json');
  writeFileSync(findings, JSON.stringify([
    { title: '[P3] Checkout button overlaps on phones', body: 'Still at 390 px.', labels: ['type:bug'] },
    { title: '[P1] Orders visible to other users', body: 'RLS missing on orders.\nSecond line.', labels: ['type:bug', 'risk:security'] },
  ]));
  const out = json(s.run('issues.mjs', ['file', '--repo', 'tester/shop', '--findings', findings]));
  assert.equal(out.created.length, 1);
  assert.equal(out.commented[0].number, 7);
  const st = s.gh();
  const made = st.issues.find((i) => i.title.startsWith('[P1]'));
  assert.deepEqual(made.labels.map((l) => l.name ?? l), ['type:bug', 'risk:security']);
  assert.match(made.body, /Second line/);
  assert.equal(st.issues.find((i) => i.number === 7).comments.length, 1);
});

test('state.mjs: sets STATE.md lines, adds new ones, commits only the named files', () => {
  const s = sandbox();
  const repo = product(s, 'shop', { 'audits/qa.md': 'old' });
  writeFileSync(join(repo, 'audits', 'qa.md'), 'new summary');
  writeFileSync(join(repo, 'unrelated.txt'), 'leave me');
  const env = { ...s.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' };
  const r = spawnSync('node', [join(plugin, 'scripts', 'state.mjs'), 'set', 'stage=building', 'next=say: verify it', 'deploy-ready=no', '--dir', repo, '--commit', 'Build spec 2', '--add', 'audits/qa.md'], { env, encoding: 'utf8' });
  const out = json(r);
  assert.ok(out.commit, r.stderr);
  const state = readFileSync(join(repo, 'product', 'STATE.md'), 'utf8');
  assert.match(state, /^stage: building$/m);
  assert.match(state, /^next: say: verify it$/m);
  assert.match(state, /^deploy-ready: no\n\n## Where I left off/m, 'new keys join the header, before the first blank line');
  const files = spawnSync('git', ['-C', repo, 'show', '--name-only', '--format=', 'HEAD'], { encoding: 'utf8' }).stdout;
  assert.match(files, /product\/STATE\.md/);
  assert.match(files, /audits\/qa\.md/);
  assert.doesNotMatch(files, /unrelated/);
});

test('context-pack.mjs: commands, layout and each touched file\'s exports, on one page', () => {
  const s = sandbox();
  const repo = product(s, 'shop', {
    'src/plan.ts': 'export function planWeek() {}\nexport const MAX = 3;\nexport type Shift = string;\nfunction hidden() {}\n',
    'api/app.py': 'def handler():\n    pass\nclass Order:\n    pass\n',
  });
  const out = json(s.run('context-pack.mjs', ['--dir', repo, '--files', 'src/plan.ts,api/app.py,src/new.ts']));
  const md = readFileSync(join(repo, out.out), 'utf8');
  assert.match(md, /test: `node --test`/);
  assert.match(md, /`src\/plan\.ts` \(5 lines\): planWeek, MAX, Shift/);
  assert.doesNotMatch(md, /hidden/);
  assert.match(md, /`api\/app\.py` \(5 lines\): handler, Order/);
  assert.match(md, /`src\/new\.ts` \(new file\)/);
  assert.ok(md.split('\n').length < 100);
});

test('names.mjs and shots.mjs: say how to use them when called without what they need', () => {
  const s = sandbox();
  assert.equal(s.run('names.mjs', []).status, 1);
  const shots = s.run('shots.mjs', []);
  assert.equal(shots.status, 1);
  assert.match(shots.stderr, /Usage: shots\.mjs --url/);
  assert.match(shots.stderr, /--storage <sample\.json>/);
  const briefs = (f) => readFileSync(join(plugin, 'skills', 'design', 'briefs', f), 'utf8');
  assert.match(briefs('screens.md'), /\.artifacts\/design\/sample\.json/);
  assert.match(briefs('critique.md'), /--storage \.artifacts\/design\/sample\.json/);
});

test('contrast.mjs: WCAG ratios for every pair in one call; large text needs 3:1', () => {
  const s = sandbox();
  const r = s.run('contrast.mjs', ['#1a1a1a on #fffbe6', '#999 on #fff', '#767676 on #fff:large', 'red on blue']);
  assert.equal(r.status, 1);
  const out = json(r);
  assert.deepEqual(out.results.map((x) => x.aa), [true, false, true, undefined]);
  assert.equal(out.results[1].ratio, 2.85);
  assert.deepEqual(out.failing, ['#999 on #fff', 'red on blue']);
  assert.equal(s.run('contrast.mjs', ['#000 on #fff']).status, 0);
});

test('design: a family, then three references, then one contract from the pick; previews only when asked, and thrown away', () => {
  const card = readFileSync(join(plugin, 'skills', 'design', 'SKILL.md'), 'utf8');
  assert.match(card, /moodboard\.mjs" families/);
  assert.match(card, /moodboard\.mjs"? refs --family/);
  // Flow case C10 (the grill, round 5): 3 styles first, drawn on their product, then that style's live sites.
  assert.match(card, /Three styles first, on their product[\s\S]*specimens\.mjs[\s\S]*shots\.mjs[\s\S]*That style's sites:[^\n]*refs --family/);
  assert.match(card, /task "motion"/);
  assert.match(readFileSync(join(plugin, 'skills', 'design', 'briefs', 'critique.md'), 'utf8'), /review-animations/);
  const brief = readFileSync(join(plugin, 'skills', 'design', 'briefs', 'contract.md'), 'utf8');
  assert.match(brief, /take properties from the pick, never its content/);
  assert.match(brief, /contrast\.mjs/);
  assert.match(brief, /take only the decision from the picked one, never its code/);
  assert.match(card, /"Not sure"\*\* or torn: "\*\*see it on my app\*\*"[^\n]*preview\.md/);
  const preview = readFileSync(join(plugin, 'skills', 'design', 'briefs', 'preview.md'), 'utf8');
  assert.match(preview, /throwaway/);
  assert.match(preview, /real copy for this product/);
  assert.match(preview, /shots\.mjs" --serve \.artifacts\/design\/previews/);
  const critique = readFileSync(join(plugin, 'skills', 'design', 'briefs', 'critique.md'), 'utf8');
  for (const law of ['Fitts', 'Von Restorff', 'Jakob', 'Doherty', 'goal gradient: never faked', 'peak-end', 'Miller']) assert.ok(critique.includes(law), law);
  assert.match(readFileSync(join(plugin, 'skills', 'design', 'briefs', 'screens.md'), 'utf8'), /\*\*Feedback states\*\*[\s\S]*pending → done or failed[\s\S]*says what's missing/);
  assert.match(brief, /Simple first/);
  assert.match(brief, /exactly one of `threejs-shaders`/);
  assert.match(readFileSync(join(plugin, 'skills', 'design', 'briefs', 'screens.md'), 'utf8'), /craft-floor\.md/);
});

test('session-state hook: a product session gets its state, an opening choice and one tip; elsewhere, the most recent product', () => {
  const s = sandbox();
  const repo = product(s, 'shop', { 'README.md': '# Shop\n' });
  const ctx = (cwd) => { const r = hook('session-state.mjs', { cwd }, s.env); return r.stdout ? JSON.parse(r.stdout).hookSpecificOutput.additionalContext : ''; };
  let c = ctx(repo);
  assert.match(c, /stage: spec/);
  assert.match(c, /next: say: design it/);
  assert.match(c, /\*\*Done:\*\* the spec/);
  // The opening: only when the first message doesn't say what to do; the product first, recommended; at most 4 lines.
  assert.match(c, /doesn't say what to do, show this choice\. If it asks for something, do it: anything about their products, ideas or code goes through \/founder:ceo/);
  assert.match(c, /1\. \*\*Carry on with Shop\*\*: design it, about 20 minutes \(recommended\)\n2\. \*\*Something new:\*\* an idea of yours, or "\*\*find me ideas\*\*"\n3\. \*\*Not sure:\*\*/);
  assert.doesNotMatch(c, /Another project/, 'no other projects, so no such option');
  // One tip, fitting the next step, and never the same one twice.
  assert.match(c, /One tip for this session[^\n]*natural pause[^\n]*\*\*see it on my app\*\*/);
  // Then the tips for any stage, then none: once every fitting tip was shown, sessions stay quiet.
  const later = [0, 1, 2].map(() => ctx(repo).match(/One tip for this session: [^:]*: (.+)$/m)?.[1] ?? null);
  assert.match(later[0], /\*\*pause\*\*/);
  assert.match(later[1], /"Not sure" is always a fine answer/);
  assert.equal(later[2], null);
  // Elsewhere: the product worked on most recently (its STATE.md changed last), the others behind one option.
  const products = join(s.root, 'products');
  gitRepo(join(products, 'rota'), { 'README.md': '# Rota Meals\n', 'product/STATE.md': 'stage: building\nnext: say: verify it\n' });
  gitRepo(join(products, 'pack'), { 'README.md': '# Pack\n', 'product/STATE.md': 'stage: spec\nnext: the outside-test prerequisites in HANDOFF.md, then a close-friend test, then post the launch\n' });
  const old = new Date(Date.now() - 86_400_000);
  utimesSync(join(products, 'pack', 'product', 'STATE.md'), old, old);
  const plain = gitRepo(join(s.root, 'notes'), { 'a.md': 'x' });
  c = ctx(plain);
  assert.match(c, /most recent first: Rota Meals, Pack\./);
  assert.match(c, /1\. \*\*Carry on with Rota Meals\*\*: verify it \(every screen, speed, security\), about 12 minutes \(recommended\)\n2\. \*\*Another project\*\* \(1 more; list them only if picked\)\n3\. \*\*Something new/);
  // A long next step shows only its first step.
  utimesSync(join(products, 'pack', 'product', 'STATE.md'), new Date(), new Date());
  assert.match(ctx(plain), /1\. \*\*Carry on with Pack\*\*: the outside-test prerequisites in HANDOFF\.md \(recommended\)/);
  // Cheap: a few hundred tokens, and quick.
  // The folder's path isn't ours to shorten, and it's longer on some computers: measured without it.
  const ours = c.replaceAll(s.root.replaceAll('\\', '/'), '');
  assert.ok(ours.length < 1150, `${ours.length} characters`);
  const t0 = Date.now(); ctx(plain); assert.ok(Date.now() - t0 < 1500, `took ${Date.now() - t0} ms`);
  // No workspace products and not a product: silent, as before.
  const bare = sandbox();
  assert.equal(hook('session-state.mjs', { cwd: gitRepo(join(bare.root, 'notes'), { 'a.md': 'x' }) }, bare.env).stdout, '');
  // A first session (no products yet), outside any git repo: a greeting gets the plugin's welcome (flow case C1: "hi"
  // got a generic reply, because nothing sent a greeting to the plugin). Inside someone's own repo: silent.
  const { STUDIO_DIR: _ws, ...noWorkspace } = bare.env;
  const fresh = { ...noWorkspace, FOUNDER_STATE_DIR: join(bare.root, 'fresh-state') };
  const home = join(bare.root, 'home'); mkdirSync(home, { recursive: true });
  for (const env of [fresh, bare.env]) {
    const out = hook('session-state.mjs', { cwd: home }, env).stdout;
    const said = out ? JSON.parse(out).hookSpecificOutput.additionalContext : '';
    assert.match(said, /only a greeting[\s\S]*\/founder:ceo/, 'a greeting goes to the front door');
    assert.match(said, /take a look at my app[\s\S]*\/founder:ceo/, 'and so does code they bring (C4: plain Claude wrote the app itself)');
  }
  assert.equal(hook('session-state.mjs', { cwd: gitRepo(join(bare.root, 'their-repo'), { 'a.md': 'x' }) }, fresh).stdout, '');
});

test('after-edit hook: stops garbled text as soon as it is written, only in product repos', () => {
  const s = sandbox();
  const repo = product(s, 'shop', { 'src/ok.ts': 'export const a = "–";\n' });
  const garbled = join(repo, 'src', 'bad.ts');
  writeFileSync(garbled, 'export const label = "Early â€“ late";\n');
  const bad = hook('after-edit.mjs', { tool_input: { file_path: garbled } }, s.env);
  assert.equal(bad.status, 2);
  assert.match(bad.stderr, /Garbled characters in src[\\/]bad\.ts/);
  assert.equal(hook('after-edit.mjs', { tool_input: { file_path: join(repo, 'src', 'ok.ts') } }, s.env).status, 0);
  const plain = gitRepo(join(s.root, 'notes'), { 'b.md': 'â€“ fine here, not a product' });
  assert.equal(hook('after-edit.mjs', { tool_input: { file_path: join(plain, 'b.md') } }, s.env).status, 0);
});

test('read-guard hook: refuses installed code, big raw logs and huge files; allows the rest', () => {
  const s = sandbox();
  const repo = product(s, 'shop', { 'src/app.ts': 'export {}\n' });
  mkdirSync(join(repo, 'node_modules', 'x'), { recursive: true });
  writeFileSync(join(repo, 'node_modules', 'x', 'index.js'), 'module.exports = 1');
  mkdirSync(join(repo, '.artifacts', 'verify'), { recursive: true });
  writeFileSync(join(repo, '.artifacts', 'verify', 'semgrep.json'), 'x'.repeat(150_000));
  const deny = (f, extra = {}) => { const r = hook('read-guard.mjs', { tool_input: { file_path: f, ...extra } }, s.env); return r.stdout ? JSON.parse(r.stdout).hookSpecificOutput.permissionDecision : 'allow'; };
  assert.equal(deny(join(repo, 'node_modules', 'x', 'index.js')), 'deny');
  assert.equal(deny(join(repo, '.artifacts', 'verify', 'semgrep.json')), 'deny');
  assert.equal(deny(join(repo, '.artifacts', 'verify', 'semgrep.json'), { offset: 1, limit: 50 }), 'allow', 'a partial read is already lean');
  assert.equal(deny(join(repo, 'src', 'app.ts')), 'allow');
});

test('agent-log hook: records each agent\'s turns, tokens and model from its own log', () => {
  const s = sandbox();
  const repo = product(s, 'shop');
  const log = join(s.root, 'agent.jsonl');
  const turn = (id, cr) => JSON.stringify({ type: 'assistant', message: { id, model: 'claude-opus-5-5', usage: { input_tokens: 10, cache_read_input_tokens: cr, cache_creation_input_tokens: 0, output_tokens: 5 } } });
  writeFileSync(log, [turn('a', 1000), turn('a', 1000), turn('b', 3000)].join('\n'));
  hook('agent-log.mjs', { cwd: repo, agent_transcript_path: log, agent_type: 'founder:architect', agent_id: 'x1' }, s.env);
  const line = JSON.parse(readFileSync(join(repo, '.artifacts', 'agent-usage.jsonl'), 'utf8').trim());
  assert.deepEqual([line.agent, line.calls, line.tokens, line.maxTurn, line.model], ['founder:architect', 2, 4030, 3010, 'claude-opus-5-5']);
  assert.ok(existsSync(join(repo, '.artifacts')));
});

test('read-guard hook: the plugin\'s own scripts are run, not read; the refusal carries their usage', () => {
  const s = sandbox();
  const script = join(plugin, 'scripts', 'setup-product.mjs');
  const r = hook('read-guard.mjs', { tool_input: { file_path: script } }, s.env);
  const out = JSON.parse(r.stdout).hookSpecificOutput;
  assert.equal(out.permissionDecision, 'deny');
  assert.match(out.permissionDecisionReason, /Usage: node setup-product\.mjs/);
  assert.equal(hook('read-guard.mjs', { tool_input: { file_path: script, limit: 20 } }, s.env).stdout, '', 'a partial read still goes through');
  assert.equal(hook('read-guard.mjs', { tool_input: { file_path: join(plugin, 'references', 'journey.md') } }, s.env).stdout, '');
});

test('done.mjs: a stage is finished only when its files say so; the design critique can\'t be skipped', () => {
  const s = sandbox();
  const repo = product(s, 'shop', { 'DESIGN.md': '# Design\n\n## Tokens\n\nx\n\n## Components\n\nx\n\n## Screens\n\nx\n' });
  const check = () => json(s.run('done.mjs', ['design', '--dir', repo]));
  let out = check();
  assert.equal(out.ok, false);
  assert.ok(out.missing.some((m) => /critique was written/.test(m.what) && /brief C/.test(m.do)));
  mkdirSync(join(repo, '.artifacts', 'design'), { recursive: true });
  mkdirSync(join(repo, '.artifacts', '2026-11-30', 'shots'), { recursive: true });
  writeFileSync(join(repo, '.artifacts', '2026-11-30', 'shots', 'home-390x844.png'), 'png');
  writeFileSync(join(repo, '.artifacts', 'design', 'critique.md'), '1. Home: tap targets too small\n');
  writeFileSync(join(repo, '.artifacts', 'design', 'references.md'), 'Likes 2 and 5.\n');
  out = check();
  assert.deepEqual(out.missing.map((m) => m.do), ['design brief B, "apply the fix list"']);
  writeFileSync(join(repo, '.artifacts', 'design', 'critique.md'), '1. Home: tap targets too small\nApplied: 2026-11-30, 1 of 1 items (the 390 px re-shoot was not run)\n');
  assert.ok(check().missing.some((m) => /checked on screen/.test(m.what)), 'fixes nobody looked at keep the stage open');
  writeFileSync(join(repo, '.artifacts', 'design', 'critique.md'), '1. Home: tap targets too small\nApplied: 2026-11-30, 1 of 1 items; checked: .artifacts/2026-11-30/shots/home-390x844.png (existing)\n');
  assert.ok(check().missing.some((m) => /checked on screen/.test(m.what)), "the critique's own shot doesn't count");
  mkdirSync(join(repo, '.artifacts', 'design', 'after'), { recursive: true });
  const after = join(repo, '.artifacts', 'design', 'after', 'home-390x844.png');
  writeFileSync(after, 'png');
  const old = new Date(Date.now() - 60_000);
  utimesSync(join(repo, '.artifacts', '2026-11-30', 'shots', 'home-390x844.png'), old, old);
  writeFileSync(join(repo, '.artifacts', 'design', 'critique.md'), '1. Home: tap targets too small\nApplied: 2026-11-30, 1 of 1 items; checked: `.artifacts/design/after/home-390x844.png` (hero)\n');
  assert.equal(check().ok, true);
  utimesSync(after, new Date(Date.now() - 120_000), new Date(Date.now() - 120_000));
  assert.equal(check().ok, false, 'a re-shoot older than the critique\'s shot is stale');
  utimesSync(after, new Date(), new Date());
  // An app that saves data in the browser has sample data: the re-shoot must show a filled screen too (T3 saw only empty ones).
  writeFileSync(join(repo, '.artifacts', 'design', 'sample.json'), '{"tallies":"[]"}');
  assert.ok(check().missing.some((m) => /with sample data/.test(m.what) && /--storage/.test(m.do)), 'an empty-only re-shoot keeps the stage open');
  writeFileSync(join(repo, '.artifacts', 'design', 'after', 'home-filled-390x844.png'), 'png');
  assert.ok(!check().missing.some((m) => /with sample data/.test(m.what)));
  writeFileSync(join(repo, 'src-new.tsx'), 'export {}\n');
  assert.ok(check().missing.some((m) => /work is committed \(1 file not saved: src-new\.tsx\)/.test(m.what)), 'unsaved work keeps the stage open');
  const build = json(s.run('done.mjs', ['build', '--dir', repo]));
  assert.ok(build.missing.some((m) => /context pack/.test(m.what)) && build.missing.some((m) => /stage: building/.test(m.what)));
});

test('stage cards are short and point at their briefs; the briefs exist and are only for agents', () => {
  // C10: the design's time and cost come before the first pick, and the close shows the re-shoot after the fixes as
  // links named by what they show (the critique's shots predate the fixes; raw paths read as clutter).
  const design = readFileSync(join(plugin, 'skills', 'design', 'SKILL.md'), 'utf8');
  assert.match(design.split('\n1.')[0], /about 20 minutes[\s\S]*usage\.mjs" start design/, 'step 0 says the time and their usage, never tokens');
  assert.match(design.split('**Close:**')[1], /design\/after/, 'the close shows the re-shoot');
  assert.match(design, /Show images only as their `link`s/, 'named links, made by the scripts (shotLink)');
  for (const [stage, briefs] of Object.entries({ design: ['look', 'contract', 'screens', 'critique'], build: ['skeleton', 'ticket', 'review'], verify: ['qa', 'security'] })) {
    // Line endings don't count: Windows checks the files out with two-byte ones.
    const card = readFileSync(join(plugin, 'skills', stage, 'SKILL.md'), 'utf8').replace(/\r\n/g, '\n');
    assert.ok(card.length < 3500, `${stage} card is ${card.length} bytes`);
    assert.match(card, new RegExp(`done\.mjs" ${stage}`), `${stage} card ends with its done check`);
    assert.match(card, /never reads the briefs|never reads? the briefs|only their summaries|never reads/i);
    for (const b of briefs) {
      // The build's briefs are handed out by its runner (build.mjs), which names each one in its reply.
      if (stage === 'build') assert.match(card, /build\.mjs" next/); else assert.ok(card.includes(`\`${b}.md\``), `${stage} card hands out ${b}.md`);
      const brief = readFileSync(join(plugin, 'skills', stage, 'briefs', `${b}.md`), 'utf8');
      assert.match(brief, /in one turn/i, `${b}.md says to read in one turn`);
      assert.match(brief, /Stop\.\s*$/m, `${b}.md ends by stopping`);
    }
  }
});

test('spec: a small change skips the interview; a look-and-feel question gets previews, not words', () => {
  const card = readFileSync(join(plugin, 'skills', 'spec', 'SKILL.md'), 'utf8');
  assert.match(card, /0\. \*\*Small change\?\*\* If it's one screen and one flow, with no sign-in, payments, deletion or change to saved data/);
  assert.match(card, /no grilling, no threat model, one ticket\./);
  assert.match(card, /The code still comes from `\/founder:build`, never the chat/, 'R3: the chat built a short-path fix itself, skipping the runner');
  assert.match(card, /want to see 2 quick versions\?[\s\S]*preview\.md`, task "layout: <the question>/);
  assert.match(readFileSync(join(plugin, 'references', 'journey.md'), 'utf8'), /\*\*Show, don't describe\.\*\*/);
});

test('tips and the build close: every phrase a tip offers is one a skill handles; the build closes in plain words', () => {
  const skills = readdirSync(join(plugin, 'skills')).map((d) => join(plugin, 'skills', d, 'SKILL.md')).filter((f) => existsSync(f)).map((f) => readFileSync(f, 'utf8').toLowerCase()).join('\n');
  const { tips } = JSON.parse(readFileSync(join(plugin, 'references', 'tips.json'), 'utf8'));
  assert.ok(tips.length >= 6 && tips.length <= 12);
  for (const t of tips) {
    assert.ok(t.tip.length <= 140, `${t.id}: one short line`);
    for (const [, phrase] of t.tip.matchAll(/\*\*([^*]+)\*\*/g)) {
      const words = phrase.toLowerCase().replace(/^make a /, '').replace(/[?]/g, '');
      assert.ok(skills.includes(words), `${t.id}: no skill handles "${phrase}"`);
    }
  }
  const card = readFileSync(join(plugin, 'skills', 'build', 'SKILL.md'), 'utf8');
  // E1, C6: the chat left out the undo line and talked on after its question.
  assert.match(card, /\*\*Close, in plain words, in this order:\*\* "What people can do now:" and the `whatsNew` lines; `tryIt`; `where`; `undo`, always/);
  assert.match(card, /Last, the one question: `ask` \(yes: `onYes`\)/);
  assert.match(card, /only on "\*\*show me the detail\*\*"/);
});

test('shots.mjs --storage: the script that fills the page survives the Windows command line and stores the sample as the app saved it', async () => {
  // R2: every --storage shot failed on Windows: the fill script's double quotes broke the command line's quoting.
  const { fillScript } = await import('../plugin/scripts/lib.mjs');
  const sample = { 'tiny-tally:v1': [{ id: 'a1', name: 'Water "big"', count: 9 }], theme: 'dark' };
  const script = fillScript(sample);
  assert.ok(!script.includes('"'), 'no double quotes: cmd.exe quoting would cut the argument');
  const store = new Map();
  globalThis.localStorage = { clear: () => store.clear(), setItem: (k, v) => store.set(k, v) };
  try { (0, eval)(script)(); } finally { delete globalThis.localStorage; }
  assert.deepEqual(JSON.parse(store.get('tiny-tally:v1')), sample['tiny-tally:v1']);
  assert.equal(store.get('theme'), 'dark', 'a string is stored as it is');
});

test('done.mjs build: a short-path change needs no threat model, and a build whose core covered the spec needs no ticket packets', () => {
  // R3: the build finished and every check passed, but the done check still asked for both, so the stage never closed.
  const s = sandbox();
  const spec = (path) => `---\ntopic: spec\nstatus: approved\n${path ? `path: ${path}\n` : ''}---\n# Spec: keep good tallies\n`;
  const repo = product(s, 'tally', { 'product/STATE.md': 'stage: building\n', 'product/features/fix/spec.md': spec('short') });
  const b = join(repo, '.artifacts', 'build');
  mkdirSync(b, { recursive: true });
  for (const f of ['context.md', 'plan-review.md']) writeFileSync(join(b, f), 'x');
  writeFileSync(join(b, 'run.json'), JSON.stringify({ phase: 'done', spec: 'product/features/fix/spec.md', suites: { test: { ok: true } } }));
  mkdirSync(join(repo, '.claude', 'skills', 'verify-app'), { recursive: true });
  writeFileSync(join(repo, '.claude', 'skills', 'verify-app', 'SKILL.md'), '# Verify\n\n- open / → add → see it\n');
  const missing = () => (json(s.run('done.mjs', ['build', '--dir', repo])).missing ?? []).map((m) => m.what).join('\n');
  assert.doesNotMatch(missing(), /threat model|packet per ticket/);
  writeFileSync(join(repo, 'product', 'features', 'fix', 'spec.md'), spec(''));
  assert.match(missing(), /threat model/, 'a spec written the full way still needs its threat model');
  assert.match(readFileSync(join(plugin, 'skills', 'spec', 'SKILL.md'), 'utf8'), /`path: short`/, 'the short path marks its spec');
  // C9: a bug fix in how saved data is read was written the short way, with no threat model.
  assert.match(readFileSync(join(plugin, 'skills', 'spec', 'SKILL.md'), 'utf8'), /a fix to how saved data is read or written counts/i, 'a saved-data fix is never the short way');
});

test('a build promises a preview link only when the pull request has one (F1: the product was not online)', async () => {
  const { tryItLine } = await import('../plugin/scripts/lib.mjs');
  const pr = 'https://github.com/o/r/pull/9';
  assert.match(tryItLine(pr, '{"statusCheckRollup":[{"name":"check"},{"name":"gitleaks"}],"comments":[]}'), /ask me to start it/);
  assert.match(tryItLine(pr, '{"statusCheckRollup":[{"context":"Vercel","state":"FAILURE"}],"comments":[{"body":"Moved to Cloudflare later"}]}'), /ask me to start it/, 'a host\'s name alone is no link');
  assert.match(tryItLine(pr, '{"comments":[{"body":"Preview: https://shop-git-x.vercel.app"}]}'), /pull\/9 and its preview link/);
  assert.match(tryItLine(undefined), /ask me to start it/);
});

test('founders are never offered a command that is not in the menu (E1, C18: "/founder:setup", "/founder:capture")', () => {
  const menu = /^(ceo|check|prove|build|ask|pause|resume)$/;
  const hidden = (text) => [...text.matchAll(/\/founder:([a-z-]+)/g)].map((m) => m[1]).filter((c) => !menu.test(c));
  // What setup reads out to the founder, word for word.
  const { $comment, ...shown } = JSON.parse(readFileSync(join(plugin, 'requirements.json'), 'utf8'));
  assert.ok($comment);
  assert.deepEqual(hidden(JSON.stringify(shown)), []);
  // A step that says what to offer gives the words, not the command.
  for (const s of readdirSync(join(plugin, 'skills'))) {
    const card = readFileSync(join(plugin, 'skills', s, 'SKILL.md'), 'utf8');
    for (const m of card.matchAll(/\b(?:offer|recommend|suggest) `\/founder:([a-z-]+)/gi)) assert.match(m[1], menu, `${s} offers /founder:${m[1]}`);
  }
});

test('a long failing log keeps the line that says what failed, not only its end (F1)', async () => {
  const { tail } = await import('../plugin/scripts/lib.mjs');
  const log = ['> next build', "Module not found: Can't resolve 'zod'", ...Array.from({ length: 60 }, (_, i) => `    at trace ${i}`)].join('\n');
  const out = tail(log, 20);
  assert.match(out, /^Module not found: Can't resolve 'zod'\n…\n/);
  assert.match(out, /trace 59$/);
  assert.equal(tail('one\ntwo', 20), 'one\ntwo', 'a short log stays as it is');
});

test('a screenshot comes as a ready link, named by what it shows, even in a folder with a space (E1, C10: founders got long paths)', async () => {
  const { shotLink } = await import('../plugin/scripts/lib.mjs');
  const cwd = join(sandbox().root, 'Product Catalog', 'app');
  assert.equal(shotLink('Duolingo', join(cwd, '.artifacts', 'design', 'refs', 'duo.png'), cwd), '[Duolingo](.artifacts/design/refs/duo.png)');
  assert.match(shotLink('Home', join(cwd, '..', 'other', 'x.png'), cwd), /^\[Home\]\([^ ]*Product%20Catalog\/other\/x\.png\)$/);
  const card = readFileSync(join(plugin, 'skills', 'design', 'SKILL.md'), 'utf8');
  assert.match(card, /their `link`s/);
  assert.match(card, /never [^.]*edits the app/);
});

test('state.mjs: a new next step replaces the old one everywhere a session reads it (E1, C11: "spec it" after the build)', () => {
  const s = sandbox();
  const repo = gitRepo(join(s.root, 'app'), { 'product/services.json': '{}', 'product/STATE.md': readFileSync(join(plugin, 'templates', 'product', 'product', 'STATE.md'), 'utf8') });
  const r = s.run('state.mjs', ['set', 'next=say: verify it', '--dir', repo]);
  assert.equal(r.status, 0, r.stderr);
  const seen = spawnSync('node', [join(plugin, 'scripts', 'hooks', 'session-state.mjs')], { env: s.env, encoding: 'utf8', input: JSON.stringify({ cwd: repo }) }).stdout;
  assert.match(readFileSync(join(repo, 'product', 'STATE.md'), 'utf8'), /Next step:\*\* say: verify it/);
  assert.match(seen, /next: say: verify it/);
  assert.doesNotMatch(seen, /spec it/);
});
