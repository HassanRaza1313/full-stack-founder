// The product template's guardrails: our lint rules (GritQL in .biome/), the ratchet that lets a new rule land on code
// that already breaks it, and learn.mjs's inputs (mutation survivors, the founder's pull request comments).
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { plugin, script } from './helpers.mjs';

const template = join(plugin, 'templates', 'product');
const { NODE_TEST_CONTEXT: _nested, ...env } = process.env;

test('the template\'s lint rules: each names itself, setup wires every one, CI runs the ratchet', () => {
  const grit = readdirSync(join(template, '.biome')).filter((f) => f.endsWith('.grit'));
  assert.deepEqual(grit.sort(), ['no-outside-fetch.grit', 'no-raw-colors.grit', 'no-raw-env.grit', 'no-type-cast.grit', 'no-use-effect.grit']);
  for (const f of grit) assert.match(readFileSync(join(template, '.biome', f), 'utf8'), new RegExp(`message = "${f.replace('.grit', '')}: `), f);
  assert.match(readFileSync(join(plugin, 'scripts', 'setup-product.mjs'), 'utf8'), /readdirSync\(join\(target, '\.biome'\)\)\.filter\(\(f\) => f\.endsWith\('\.grit'\)\)/);
  assert.match(readFileSync(join(template, '.github', 'workflows', 'ci.yml'), 'utf8'), /pnpm check\r?\n\s+- run: node \.biome\/ratchet\.mjs/);
  assert.equal(readFileSync(join(template, '.biome', 'baseline.json'), 'utf8').trim(), '{}', 'a new product starts with nothing ratcheted');
  // The rules the template's own prose used to state are now enforced, and its code keeps them.
  const code = (dir) => readdirSync(dir, { recursive: true }).map(String).filter((f) => /\.tsx?$/.test(f) && !/config|\.test\./.test(f)).map((f) => [f.replace(/\\/g, '/'), readFileSync(join(dir, f), 'utf8')]);
  for (const [f, text] of code(join(template, 'apps', 'web'))) {
    if (!f.startsWith('lib/adapters/')) assert.doesNotMatch(text, /\bfetch\(\s*[`"'][^/]/, `${f}: an outside call outside the adapters`);
    assert.doesNotMatch(text, /process\.env\.(?!NEXT_PUBLIC_|NODE_ENV|CI\b)/, `${f}: a setting read without serverEnv()`);
    assert.doesNotMatch(text, /\buse(Layout)?Effect\(/, `${f}: an effect in a screen`);
  }
});

function ratchetRepo() {
  const dir = mkdtempSync(join(tmpdir(), 'ratchet-'));
  cpSync(join(template, '.biome'), join(dir, '.biome'), { recursive: true });
  writeFileSync(join(dir, 'biome.json'), JSON.stringify({ linter: { rules: { suspicious: { noExplicitAny: 'error' } } } }));
  const lint = join(dir, 'lint.txt');
  // A stand-in for Biome: prints whatever lint.txt holds, in its --reporter=github format.
  const fake = join(dir, 'fake-lint.mjs');
  writeFileSync(fake, `process.stdout.write(require('node:fs').readFileSync(${JSON.stringify(lint)}, 'utf8'));`.replace("require('node:fs')", "(await import('node:fs'))"));
  const say = (n, m) => writeFileSync(lint, [...Array(n)].map(() => '::error title=plugin,file=apps/web/app/x.tsx,line=1::no-use-effect: No effects').concat([...Array(m)].map(() => '::error title=lint/suspicious/noExplicitAny,file=a.ts,line=1::any')).join('\n'));
  const run = (...a) => spawnSync('node', [join(dir, '.biome', 'ratchet.mjs'), ...a], { encoding: 'utf8', env: { ...env, RATCHET_LINT_CMD: `node "${fake}"` } });
  return { dir, say, run, baseline: () => JSON.parse(readFileSync(join(dir, '.biome', 'baseline.json'), 'utf8')) };
}

test('ratchet: a new rule on old code becomes a warning with a baseline; more fails, fewer locks in, zero is an error again', () => {
  const r = ratchetRepo();
  r.say(3, 1);
  assert.equal(r.run().status, 1, 'before --init, existing problems fail');
  assert.match(r.run('--init').stdout, /no-use-effect \(3 today/);
  assert.deepEqual(r.baseline(), { 'no-use-effect': 3, 'suspicious/noExplicitAny': 1 });
  assert.match(readFileSync(join(r.dir, '.biome', 'no-use-effect.grit'), 'utf8'), /severity = "warn"/);
  assert.equal(JSON.parse(readFileSync(join(r.dir, 'biome.json'), 'utf8')).linter.rules.suspicious.noExplicitAny, 'warn');
  assert.equal(r.run().status, 0);
  r.say(4, 1);
  const rose = r.run();
  assert.equal(rose.status, 1);
  assert.match(rose.stderr, /no-use-effect: 4, was 3/);
  r.say(1, 0);
  assert.match(r.run().stdout, /lower/);
  r.run('--update');
  assert.deepEqual(r.baseline(), { 'no-use-effect': 1 });
  assert.equal(JSON.parse(readFileSync(join(r.dir, 'biome.json'), 'utf8')).linter.rules.suspicious.noExplicitAny, 'error', 'cleared: an error again');
});

// The GritQL rules themselves, with a real Biome when one is available (BIOME_BIN, or the test sandbox's product).
const biome = process.env.BIOME_BIN || ['D:/Code/Product Catalog/_smoke/0.10-build-full/products/rota-meals/node_modules/.bin/biome'].find((b) => existsSync(b) || existsSync(`${b}.cmd`));
test('the GritQL rules catch what they say, and leave adapters, hooks, env.ts and `as const` alone', { skip: biome ? false : 'no Biome binary here (set BIOME_BIN)' }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'grit-'));
  cpSync(join(template, '.biome'), join(dir, '.biome'), { recursive: true });
  const put = (f, body) => { mkdirSync(dirname(join(dir, f)), { recursive: true }); writeFileSync(join(dir, f), body); };
  put('biome.json', JSON.stringify({ plugins: readdirSync(join(dir, '.biome')).filter((f) => f.endsWith('.grit')).map((f) => `./.biome/${f}`), linter: { rules: { recommended: false } }, formatter: { enabled: false } }));
  put('apps/web/app/bad.tsx', 'import { useEffect } from "react";\nexport async function a() { await fetch("https://api.x.com"); await fetch("/api/ok"); const u = process.env.SECRET_KEY; const p = process.env.NEXT_PUBLIC_X; const n = 1 as unknown as string; const c = [1] as const; return [u, p, n, c]; }\nexport function C() { useEffect(() => {}, []); return null; }\n');
  put('apps/web/lib/adapters/ok.ts', 'export async function a() { const r = await fetch("https://api.x.com"); return (await r.json()) as { ok: boolean }; }\n');
  put('apps/web/lib/hooks/use-x.ts', 'import { useEffect } from "react";\nexport function useX() { useEffect(() => {}, []); }\n');
  put('packages/shared/src/env.ts', 'export const e = process.env.SECRET_KEY;\n');
  const r = spawnSync(`"${biome}" lint --reporter=github --max-diagnostics=none .`, { cwd: dir, shell: true, encoding: 'utf8' });
  // The template's own code keeps every rule.
  cpSync(join(template, 'apps'), join(dir, 'tpl', 'apps'), { recursive: true });
  cpSync(join(template, 'packages'), join(dir, 'tpl', 'packages'), { recursive: true });
  const own = spawnSync(`"${biome}" lint --reporter=github --max-diagnostics=none tpl`, { cwd: dir, shell: true, encoding: 'utf8' });
  assert.deepEqual([...own.stdout.matchAll(/^::\w+ title=plugin,file=([^,]+).*?::([\w-]+):/gm)].map((m) => `${m[1]} ${m[2]}`), [], 'the template breaks its own rules');
  // The ratchet ships in every product, so it passes the product's own strict lint (setup-product.mjs's rules).
  const strict = join(dir, 'strict'); mkdirSync(join(strict, '.biome'), { recursive: true });
  cpSync(join(template, '.biome', 'ratchet.mjs'), join(strict, '.biome', 'ratchet.mjs'));
  writeFileSync(join(strict, 'biome.json'), JSON.stringify({ linter: { enabled: true, rules: { recommended: true, suspicious: { noExplicitAny: 'error', noConsole: { level: 'error', options: { allow: ['error', 'warn', 'info'] } } } } } }));
  const ratchetLint = spawnSync(`"${biome}" lint --reporter=github --max-diagnostics=none .biome/ratchet.mjs`, { cwd: strict, shell: true, encoding: 'utf8' });
  assert.equal(ratchetLint.status, 0, ratchetLint.stdout + ratchetLint.stderr);
  const hits = [...r.stdout.matchAll(/file=([^,]+),line=\d+.*?::([\w-]+):/g)].map((m) => `${m[1].replace(/\\/g, '/')} ${m[2]}`).sort();
  assert.deepEqual(hits, ['apps/web/app/bad.tsx no-outside-fetch', 'apps/web/app/bad.tsx no-raw-env', 'apps/web/app/bad.tsx no-type-cast', 'apps/web/app/bad.tsx no-type-cast', 'apps/web/app/bad.tsx no-use-effect'], r.stdout + r.stderr);
});

test('learn.mjs: mutation survivors are weak tests, the founder\'s PR comments count double, accepting gives the builder its task', () => {
  const dir = mkdtempSync(join(tmpdir(), 'learn-'));
  const put = (f, body) => { mkdirSync(dirname(join(dir, f)), { recursive: true }); writeFileSync(join(dir, f), body); };
  put('docs/engineering.md', '# Engineering\n');
  put('.biome/ratchet.mjs', '');
  put('.artifacts/build/run.json', JSON.stringify({ pr: 'https://github.com/o/r/pull/3', mutation: { survivors: [{ file: 'a.ts', line: 3, from: '+', to: '-' }, { file: 'b.ts', line: 9, from: '<=', to: '<' }] } }));
  const bin = join(dir, 'bin'); mkdirSync(bin);
  writeFileSync(join(bin, 'gh.cmd'), '@echo Opening it in a second tab overwrote my newer edit\r\n');
  writeFileSync(join(bin, 'gh'), '#!/bin/sh\necho "Opening it in a second tab overwrote my newer edit"\n', { mode: 0o755 });
  const learn = (...a) => JSON.parse(spawnSync('node', [script('learn.mjs'), '--dir', dir, ...a], { encoding: 'utf8', env: { ...env, PATH: `${bin}${process.platform === 'win32' ? ';' : ':'}${env.PATH}` } }).stdout);
  const r = learn();
  assert.deepEqual(r.proposals.map((p) => [p.kind, p.founder]).sort(), [['cross-tab', true], ['weak-tests', false]]);
  assert.deepEqual(learn('--offline').proposals.map((p) => p.kind), ['weak-tests'], 'offline: no pull request comments');
  const a = learn('--accept', 'cross-tab');
  assert.match(a.task, /version check[\s\S]*ratchet\.mjs --init/);
});

test('verify.mjs lists the code\'s known shortcuts; the review input flags comment-heavy changes', () => {
  const dir = mkdtempSync(join(tmpdir(), 'debt-'));
  const put = (f, body) => { mkdirSync(dirname(join(dir, f)), { recursive: true }); writeFileSync(join(dir, f), body); };
  put('src/a.ts', 'export const a = 1; // shortcut: one region only, add more at 1,000 users\n');
  put('product/services.json', '{"commands":{}}');
  const git = (...a) => spawnSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { cwd: dir, encoding: 'utf8' });
  git('init', '-q', '-b', 'main'); git('add', '-A'); git('commit', '-q', '-m', 'x');
  const v = JSON.parse(spawnSync('node', [script('verify.mjs'), '--dir', dir, '--only', 'ratchet'], { encoding: 'utf8', env }).stdout);
  assert.deepEqual(v.debt, [{ file: 'src/a.ts', line: 1, text: 'one region only, add more at 1,000 users' }]);
  assert.match(v.notRun.join(), /no lint ratchet/);
  // The runner's review input: 60 added lines, 20 of them comments.
  put('spec.md', '# Spec\n\n## User stories\n\n1. **A.** A.\n');
  put('product/services.json', JSON.stringify({ commands: { testFiles: 'node --test {files}', test: 'node --test' } }));
  put('.gitignore', '.artifacts/\n'); git('add', '-A'); git('commit', '-q', '-m', 'spec');
  const next = () => JSON.parse(spawnSync('node', [script('build.mjs'), 'next', '--dir', dir, '--no-push'], { encoding: 'utf8', env }).stdout);
  spawnSync('node', [script('build.mjs'), 'next', '--dir', dir, '--no-push', '--spec', 'spec.md'], { encoding: 'utf8', env });
  const body = [...Array(40)].map((_, i) => `export const v${i} = ${i};`).concat([...Array(20)].map((_, i) => `// works around the cache bug ${i}`)).join('\n');
  put('src/b.mjs', `${body}\n`);
  put('tests/b.test.mjs', 'import { test } from "node:test"; import assert from "node:assert"; import { v1 } from "../src/b.mjs";\ntest("[S1] a", () => assert.equal(v1, 1));\n');
  put('.artifacts/build/context.md', 'x'); put('.artifacts/build/plan-review.md', 'x');
  git('add', '-A'); git('commit', '-q', '-m', 'core');
  assert.equal(next().step, 'review');
  assert.match(readFileSync(join(dir, '.artifacts', 'build', 'review-input.md'), 'utf8'), /## Comments\n3\d% of the added lines are comments \(over 10%\)/);
});

test('feature map: every page, its heading and the links that reach it, written into the verification skill; triage tries bugs first', () => {
  const dir = mkdtempSync(join(tmpdir(), 'features-'));
  const put = (f, body) => { mkdirSync(dirname(join(dir, f)), { recursive: true }); writeFileSync(join(dir, f), body); };
  put('product/services.json', '{"commands":{"url":"http://localhost:3000"}}');
  put('apps/web/app/page.tsx', 'export default function P() { return <main><h1>Your meals</h1><a href="/plan">Plan the week</a></main>; }\n');
  put('apps/web/app/(app)/plan/page.tsx', 'export default function P() { return <h1>This week&rsquo;s plan</h1>; }\n');
  put('apps/web/app/recipes/[id]/page.tsx', 'export const metadata = { title: "A recipe" };\nexport default function P() { return null; }\n');
  put('apps/web/components/nav.tsx', 'export const Nav = () => <nav><Link href="/plan">Plan</Link></nav>;\n');
  const run = (...a) => spawnSync('node', [script('verify-skill.mjs'), '--dir', dir, ...a], { encoding: 'utf8', env });
  run();
  assert.equal(JSON.parse(run('--features').stdout).screens, 3);
  run('--features'); // twice: replaced, not added again
  const skill = readFileSync(join(dir, '.claude', 'skills', 'verify-app', 'SKILL.md'), 'utf8');
  assert.equal(skill.match(/## Feature map/g).length, 1);
  assert.match(skill, /- `\/`: Your meals\n- `\/plan`: This week's plan · reached from "Plan the week" \(apps\/web\/app\/page\.tsx\), "Plan" \(apps\/web\/components\/nav\.tsx\)\n- `\/recipes\/:id`: A recipe\n\n## Key flows/);
  assert.match(readFileSync(join(plugin, 'scripts', 'build.mjs'), 'utf8'), /verify-skill\.mjs'\)\}" --dir \. --features/);
  assert.match(readFileSync(join(plugin, 'skills', 'support', 'SKILL.md'), 'utf8'), /\*\*Bugs are tried before they're filed\*\*[\s\S]*Feature map[\s\S]*\*reproduced\*[\s\S]*\*needs details\*/);
  assert.match(readFileSync(join(plugin, 'skills', 'listen', 'SKILL.md'), 'utf8'), /Bugs are tried first/);
});

test('verify-run.mjs: picks the scope by verify\'s rules, runs the scripts, then QA and security at once, headless', () => {
  const dir = mkdtempSync(join(tmpdir(), 'verify-run-'));
  const put = (f, body) => { mkdirSync(dirname(join(dir, f)), { recursive: true }); writeFileSync(join(dir, f), body); };
  const git = (...a) => spawnSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { cwd: dir, encoding: 'utf8' });
  put('product/services.json', '{"commands":{}}'); put('.gitignore', '.artifacts/\n'); put('src/a.ts', 'export const a = 1;\n');
  git('init', '-q', '-b', 'main'); git('add', '-A'); git('commit', '-q', '-m', 'start');
  const run = (...a) => spawnSync('node', [script('verify-run.mjs'), ...a, '--told', '--dir', dir], { encoding: 'utf8', env: { ...env, FOUNDER_CLAUDE: `node "${dir}-claude.mjs"` } });
  const scope = () => JSON.parse(run('scope').stdout);
  assert.deepEqual(scope(), { scope: 'full', base: '', why: 'the first full check' });
  const today = new Date().toLocaleDateString('en-CA');
  put(`audits/security-${today}.md`, 'scope: full\n'); git('add', '-A'); git('commit', '-q', '-m', 'audit');
  put('src/b.ts', 'export const b = 2;\n'); git('add', '-A'); git('commit', '-q', '-m', 'b');
  assert.equal(scope().scope, 'changes');
  put('apps/web/app/login/page.tsx', 'export default () => null;\n'); git('add', '-A'); git('commit', '-q', '-m', 'login');
  assert.match(scope().why, /sign-in, payments, data or access \(apps\/web\/app\/login\/page\.tsx\)/);
  assert.equal(JSON.parse(run('scope', '--full').stdout).scope, 'full');
  // The run: a fake claude that writes the agent's report.
  const log = `${dir}-claude.log`;
  writeFileSync(`${dir}-claude.mjs`, [
    "import { appendFileSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';",
    "if (process.argv.includes('--version')) { console.log('2.0.0 (fake)'); process.exit(0); }",
    "const input = readFileSync(0, 'utf8');",
    `appendFileSync(${JSON.stringify(log)}, input.replace(/\\n/g, ' ') + '\\n');`,
    `const kind = /qa\\.md/.test(input) ? 'qa' : 'security'; mkdirSync('audits', { recursive: true }); writeFileSync('audits/' + kind + '-${today}.md', 'scope: full\\n');`,
    "console.log(JSON.stringify({ result: 'done, 0 P1', total_cost_usd: 0.25, duration_ms: 30000, num_turns: 4 }));",
  ].join('\n'));
  const r = run('--only', 'ratchet');
  let o; try { o = JSON.parse(r.stdout); } catch { assert.fail(r.stdout + r.stderr); }
  assert.equal(o.scope, 'full');
  assert.deepEqual(o.agents.map((a) => [a.agent, a.ok]), [['builder', true], ['architect', true]]);
  assert.deepEqual(o.reports.sort(), [`audits/qa-${today}.md`, `audits/security-${today}.md`]);
  assert.deepEqual(o.spent, { sonnet: { agents: 1, minutes: 0.5 }, opus: { agents: 1, minutes: 0.5 } });
  // A second run the same day (after fixes) reports only its own cost: T4's rerun showed both runs added up.
  const again = JSON.parse(run('--only', 'ratchet').stdout);
  assert.deepEqual(again.spent, o.spent, 'a rerun counts only itself');
  // A product with a database: setup installs the Supabase CLI inside the product (node_modules/.bin), never system-wide.
  // Verify must run that copy: a founder's machine has no global one, and the who-sees-what test was skipped as "not installed".
  put('supabase/tests/access.test.sql', 'select 1;\n');
  put('node_modules/.bin/supabase.cmd', '@echo access ok\r\n');
  put('node_modules/.bin/supabase', '#!/bin/sh\necho access ok\n');
  spawnSync('chmod', ['+x', join(dir, 'node_modules', '.bin', 'supabase')]);
  const withDb = JSON.parse(run('--only', 'ratchet').stdout);
  assert.equal(withDb.access, 'pass', `the product's own Supabase CLI ran the access test: ${withDb.access}`);
  const prompts = readFileSync(log, 'utf8');
  assert.match(prompts, /briefs[\\/]qa\.md[\s\S]*Scope: full[\s\S]*summary\.json \(don't run them again\)/);
  assert.match(prompts, /security\.md[\s\S]*Who sees what: not run: no supabase/);
});

test('verify: Semgrep writes UTF-8 on Windows; the security brief\'s /security-review can run headless', () => {
  // Semgrep (Python) wrote its JSON in the Windows code page (0x97 for a dash) in T4, which breaks UTF-8 readers.
  assert.match(readFileSync(join(plugin, 'scripts', 'verify.mjs'), 'utf8'), /PYTHONUTF8[^\n]*'1'/);
  // The architect's tools become --allowedTools headless: without Skill, /security-review was refused.
  assert.match(readFileSync(join(plugin, 'skills', 'verify', 'briefs', 'security.md'), 'utf8'), /\/security-review/);
  const tools = readFileSync(join(plugin, 'agents', 'architect.md'), 'utf8').match(/^tools:\s*(.+)$/m)[1].split(',').map((t) => t.trim());
  assert.ok(tools.includes('Skill'), tools.join(', '));
});

test('verify.mjs: the Supabase advisors run with the product\'s own CLI (setup installs it there, not system-wide)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'advisors-'));
  const put = (f, body) => { mkdirSync(dirname(join(dir, f)), { recursive: true }); writeFileSync(join(dir, f), body); };
  put('product/services.json', '{"commands":{}}'); put('supabase/config.toml', '');
  put('node_modules/.bin/supabase.cmd', '@echo []\r\n');
  put('node_modules/.bin/supabase', '#!/bin/sh\necho "[]"\n');
  spawnSync('chmod', ['+x', join(dir, 'node_modules', '.bin', 'supabase')]);
  spawnSync('git', ['init', '-q'], { cwd: dir });
  const r = spawnSync('node', [script('verify.mjs'), '--dir', dir, '--only', 'advisors'], { encoding: 'utf8' });
  const o = JSON.parse(r.stdout.slice(r.stdout.indexOf('{')));
  const step = o.steps.find((s) => s.name === 'advisors');
  assert.equal(step?.ran, true, JSON.stringify(o.notRun));
  assert.equal(step.ok, true, 'an empty list is a clean result');
  // A live run: the CLI printed a notice after its results, so an open table with personal data read as "fine".
  const says = (body) => { put('says.mjs', body); put('node_modules/.bin/supabase.cmd', `@node "${join(dir, 'says.mjs')}"\r\n`); put('node_modules/.bin/supabase', `#!/bin/sh\nexec node "${join(dir, 'says.mjs')}"\n`); spawnSync('chmod', ['+x', join(dir, 'node_modules', '.bin', 'supabase')]); };
  const again = () => { const x = spawnSync('node', [script('verify.mjs'), '--dir', dir, '--only', 'advisors'], { encoding: 'utf8' }); return JSON.parse(x.stdout.slice(x.stdout.indexOf('{'))).steps[0]; };
  says(`console.log(JSON.stringify([{ name: 'rls_disabled_in_public', level: 'ERROR' }])); console.error('supabase db advisors is planned for deprecation [notice]');\n`);
  const open = again(); assert.equal(open.ok, false); assert.equal(open.errors, 1);
  says("console.error('Target: local stack\\nNo issues found');\n");
  assert.equal(again().ok, true, 'nothing wrong: it prints no list at all');
  says("console.log('something new');\n");
  assert.equal(again().ok, false, 'results it can\'t read are never a pass');
});

test('every Supabase command a card or script gives runs the product\'s own CLI (setup never installs it system-wide)', () => {
  const bare = [];
  const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (e.name === 'vendor' || e.name === 'templates' ? [] : walk(join(d, e.name))) : [join(d, e.name)]));
  for (const f of walk(plugin).filter((f) => /\.(md|mjs)$/.test(f))) {
    for (const m of readFileSync(f, 'utf8').matchAll(/(^|[`'"(]\s*)supabase (login|link|db|test|start|stop|projects|gen|init)\b/g)) bare.push(`${f.slice(plugin.length + 1)}: ${m[0].trim()}`);
  }
  assert.deepEqual(bare, [], 'use `pnpm exec supabase …` (or the product script), as a founder\'s machine has it only inside the product');
});

test('verify-run: the attack scan runs on the headless path: it starts the app when Docker is here, and stops it after', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'zap-run-'));
  const bin = `${dir}-bin`; mkdirSync(bin);
  const put = (f, body) => { mkdirSync(dirname(join(dir, f)), { recursive: true }); writeFileSync(join(dir, f), body); };
  const port = 41000 + Math.floor(Math.random() * 2000);
  put('server.cjs', `require('http').createServer((q, s) => s.end('ok')).listen(${port});\n`);
  put('product/services.json', JSON.stringify({ commands: { dev: 'node server.cjs', url: `http://localhost:${port}` } }));
  spawnSync('git', ['init', '-q'], { cwd: dir });
  // A stand-in Docker: answers like the real one and records that the scan ran.
  const seen = join(bin, 'docker.log');
  writeFileSync(join(bin, 'docker.mjs'), `import { appendFileSync } from 'node:fs';\nappendFileSync(${JSON.stringify(seen)}, process.argv.slice(2).join(' ') + '\\n');\n`);
  writeFileSync(join(bin, 'docker.cmd'), `@node "${join(bin, 'docker.mjs')}" %*\r\n`);
  writeFileSync(join(bin, 'docker'), `#!/bin/sh\nexec node "${join(bin, 'docker.mjs')}" "$@"\n`, { mode: 0o755 });
  writeFileSync(`${dir}-claude.mjs`, "if (process.argv.includes('--version')) { console.log('2.0.0'); process.exit(0); }\nconsole.log(JSON.stringify({ result: 'done', total_cost_usd: 0, duration_ms: 1000, num_turns: 1 }));\n");
  const env = { ...process.env, FOUNDER_CLAUDE: `node "${dir}-claude.mjs"`, PATH: `${bin}${process.platform === 'win32' ? ';' : ':'}${process.env.PATH}` };
  const r = spawnSync('node', [script('verify-run.mjs'), '--dir', dir, '--only', 'zap'], { encoding: 'utf8', env, timeout: 120_000 });
  const o = JSON.parse(r.stdout.slice(r.stdout.indexOf('{')));
  assert.deepEqual(o.scripts.notRun, [], r.stderr);
  assert.match(readFileSync(seen, 'utf8'), /zaproxy[\s\S]*host\.docker\.internal:\d+/, 'the scan reached the app');
  const after = await fetch(`http://localhost:${port}`).then(() => 'still running', () => 'stopped');
  assert.equal(after, 'stopped', 'the app verify started is stopped after');
});

test('verify-run: a database that is off is started for its checks and stopped after; a dropped connection is tried again, never a failed check', async () => {
  // The live scan of a product with a database: nothing had started it, and a two-second network drop during the
  // scanner's first download was reported as a failed attack scan.
  const dir = mkdtempSync(join(tmpdir(), 'zap-db-'));
  const bin = `${dir}-bin`; mkdirSync(bin);
  const put = (f, body) => { mkdirSync(dirname(join(dir, f)), { recursive: true }); writeFileSync(join(dir, f), body); };
  const port = 45000 + Math.floor(Math.random() * 2000);
  const up = join(bin, 'db-up'), dbLog = join(bin, 'db.log'), dockerLog = join(bin, 'docker.log'), online = join(bin, 'online');
  put('server.cjs', `require('http').createServer((q, s) => s.end('ok')).listen(${port});\n`);
  put('build.cjs', "console.error('There was an issue establishing a connection while requesting https://fonts.googleapis.com/'); process.exit(1);\n");
  put('product/services.json', JSON.stringify({ commands: { dev: 'node server.cjs', url: `http://localhost:${port}`, build: 'node build.cjs' } }));
  put('supabase/config.toml', '');
  writeFileSync(join(bin, 'supabase.mjs'), `import { appendFileSync, existsSync, rmSync, writeFileSync } from 'node:fs';
const up = ${JSON.stringify(up)}, a = process.argv.slice(2); appendFileSync(${JSON.stringify(dbLog)}, a.join(' ') + '\\n');
if (a[0] === 'start') writeFileSync(up, ''); else if (a[0] === 'stop') rmSync(up, { force: true });
else if (!existsSync(up)) { console.error('failed to connect to postgres: ECONNREFUSED'); process.exit(1); } else if (a[0] === 'db') console.log('[]');\n`);
  put('node_modules/.bin/supabase.cmd', `@node "${join(bin, 'supabase.mjs')}" %*\r\n`);
  put('node_modules/.bin/supabase', `#!/bin/sh\nexec node "${join(bin, 'supabase.mjs')}" "$@"\n`);
  spawnSync('chmod', ['+x', join(dir, 'node_modules', '.bin', 'supabase')]);
  spawnSync('git', ['init', '-q'], { cwd: dir });
  // A stand-in Docker whose first download is cut off, as the real one's was.
  writeFileSync(join(bin, 'docker.mjs'), `import { appendFileSync, existsSync, writeFileSync } from 'node:fs';
const on = ${JSON.stringify(online)}, a = process.argv.slice(2); appendFileSync(${JSON.stringify(dockerLog)}, a.join(' ') + '\\n');
if (a[0] === 'image') process.exit(1);
if (a[0] === 'pull' && !existsSync(on)) { writeFileSync(on, ''); console.error('dial tcp: lookup ghcr.io: no such host'); process.exit(1); }
if (a[0] === 'run') writeFileSync(a[a.indexOf('-v') + 1].replace(/:\\/zap.*$/, '') + '/zap.json', '{"site":[]}');\n`);
  writeFileSync(join(bin, 'docker.cmd'), `@node "${join(bin, 'docker.mjs')}" %*\r\n`);
  writeFileSync(join(bin, 'docker'), `#!/bin/sh\nexec node "${join(bin, 'docker.mjs')}" "$@"\n`, { mode: 0o755 });
  writeFileSync(`${dir}-claude.mjs`, "if (process.argv.includes('--version')) { console.log('2.0.0'); process.exit(0); }\nconsole.log(JSON.stringify({ result: 'done', total_cost_usd: 0, duration_ms: 1000, num_turns: 1 }));\n");
  const env = { ...process.env, FOUNDER_CLAUDE: `node "${dir}-claude.mjs"`, PATH: `${bin}${process.platform === 'win32' ? ';' : ':'}${process.env.PATH}` };
  const r = spawnSync('node', [script('verify-run.mjs'), '--dir', dir, '--only', 'build,advisors,zap'], { encoding: 'utf8', env, timeout: 120_000 });
  const o = JSON.parse(r.stdout.slice(r.stdout.indexOf('{')));
  assert.deepEqual(o.scripts.failed, [], r.stdout + r.stderr);
  assert.equal(o.scripts.notRun.length, 1, o.scripts.notRun.join('\n'));
  assert.match(o.scripts.notRun[0], /^build: it needs the internet/);
  assert.match(readFileSync(dbLog, 'utf8'), /start[\s\S]*migration up[\s\S]*db advisors[\s\S]*stop/, 'started, brought up to date, checked, stopped');
  assert.ok(!existsSync(up), 'the database it started is stopped after');
  assert.equal(readFileSync(dockerLog, 'utf8').split('\n').filter((l) => l.startsWith('pull')).length, 2, 'the download is tried again');
  // Without verify-run, a database that's off is "not run", with what to do.
  const v = spawnSync('node', [script('verify.mjs'), '--dir', dir, '--only', 'advisors'], { encoding: 'utf8', env });
  const j = JSON.parse(v.stdout.slice(v.stdout.indexOf('{')));
  assert.deepEqual(j.failed, []); assert.match(j.notRun[0], /advisors: the local database isn't running/);
});

test('verify: Docker installed but its engine off is "not run", never a failed check, and the app isn\'t started for nothing', async () => {
  // R4: Docker Desktop was installed but not running; verify reported the attack scan as a failure (scripts ok: false).
  const dir = mkdtempSync(join(tmpdir(), 'zap-off-'));
  const bin = `${dir}-bin`; mkdirSync(bin);
  const put = (f, body) => { mkdirSync(dirname(join(dir, f)), { recursive: true }); writeFileSync(join(dir, f), body); };
  const port = 43000 + Math.floor(Math.random() * 2000);
  const started = join(dir, 'started.txt');
  put('server.cjs', `require('fs').writeFileSync(${JSON.stringify(started)}, 'yes'); require('http').createServer((q, s) => s.end('ok')).listen(${port});\n`);
  put('product/services.json', JSON.stringify({ commands: { dev: 'node server.cjs', url: `http://localhost:${port}` } }));
  spawnSync('git', ['init', '-q'], { cwd: dir });
  // A Docker whose command is there but whose engine is off: `docker info` fails, as Docker Desktop's does when closed.
  writeFileSync(join(bin, 'docker.mjs'), "if (process.argv[2] === '--version') { console.log('Docker version 29'); process.exit(0); }\nconsole.error('failed to connect to the docker API: is the daemon running?'); process.exit(1);\n");
  writeFileSync(join(bin, 'docker.cmd'), `@node "${join(bin, 'docker.mjs')}" %*\r\n`);
  writeFileSync(join(bin, 'docker'), `#!/bin/sh\nexec node "${join(bin, 'docker.mjs')}" "$@"\n`, { mode: 0o755 });
  writeFileSync(`${dir}-claude.mjs`, "if (process.argv.includes('--version')) { console.log('2.0.0'); process.exit(0); }\nconsole.log(JSON.stringify({ result: 'done', total_cost_usd: 0, duration_ms: 1000, num_turns: 1 }));\n");
  const env = { ...process.env, FOUNDER_CLAUDE: `node "${dir}-claude.mjs"`, PATH: `${bin}${process.platform === 'win32' ? ';' : ':'}${process.env.PATH}` };
  const r = spawnSync('node', [script('verify-run.mjs'), '--dir', dir, '--only', 'zap'], { encoding: 'utf8', env, timeout: 120_000 });
  const o = JSON.parse(r.stdout.slice(r.stdout.indexOf('{')));
  assert.deepEqual(o.scripts.failed, [], 'a closed Docker is not a failed check');
  assert.match(o.scripts.notRun.join('\n'), /zap: Docker is installed but not running/);
  assert.ok(!existsSync(started), 'no app started for a scan that can\'t run');
});
