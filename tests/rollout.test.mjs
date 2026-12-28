// What the rollout checks found (2026-12-22), each as a founder meets it.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { plugin } from './helpers.mjs';

const read = (f) => readFileSync(join(plugin, f), 'utf8');

test('pausing says it uploads the work before it does, and asks first when anyone could see it (C18)', () => {
  const card = read('skills/pause/SKILL.md');
  const at = (re) => { const i = card.search(re); assert.ok(i >= 0, String(re)); return i; };
  assert.ok(at(/say it first/i) < at(/git push -u/), 'said before the upload');
  assert.ok(at(/public[^\n]*wait for (a|their) yes/i) < at(/git push -u/), 'a public repo needs a yes');
  assert.match(card, /switch[^\n]*(say what stopped|what stopped)/i, 'switching says what stopped too');
});

test('resuming recaps in words, with no commit ids (C18)', () => {
  assert.match(read('skills/resume/SKILL.md'), /no commit ids/i);
});

test('the first questions offer at most 3 choices (C18)', () => {
  const q = read('skills/capture/SKILL.md').match(/What do you want it to be for you\?([^\n]*)/)[1];
  assert.ok(q.split(',').length <= 3, q);
  assert.match(q, /not sure/i);
});

test('an outsider finds how to report a problem or a security hole, and what data goes where', () => {
  const root = join(plugin, '..');
  const page = (f) => readFileSync(join(root, f), 'utf8');
  assert.match(page('SECURITY.md'), /Report a vulnerability/);
  assert.match(page('SECURITY.md'), /never[^\n]*(public issue|key)/i);
  const privacy = page('PRIVACY.md');
  for (const s of ['no server', 'Anthropic', 'GitHub', 'updateCheck']) assert.ok(privacy.includes(s), s);
  assert.match(page('.github/ISSUE_TEMPLATE/bug.yml'), /keys, passwords/i);
  for (const f of ['SECURITY.md', 'PRIVACY.md']) assert.ok(page('README.md').includes(`](${f})`), `README links ${f}`);
});

test('the plugin\'s own GitHub checks run pinned actions, as the products it makes do', () => {
  for (const f of ['check', 'evals', 'upstream']) for (const m of readFileSync(join(plugin, '..', '.github', 'workflows', `${f}.yml`), 'utf8').matchAll(/uses:\s*(\S+)/g)) assert.match(m[1], /@[0-9a-f]{40}$/, `${f}: ${m[1]}`);
});

test('README says what it can\'t do yet: phone-app releases, and how far a Pro plan goes', () => {
  const limits = readFileSync(join(plugin, '..', 'README.md'), 'utf8').split('## Limitations')[1].split('\n## ')[0];
  assert.match(limits, /phone app/i);
  assert.match(limits, /Pro plan/);
});

test('a release or first deploy changes the live database, not the one on this computer (live test: `db push` alone now means local)', () => {
  for (const f of ['skills/deploy/SKILL.md', 'skills/release/SKILL.md']) {
    const card = read(f);
    assert.match(card, /supabase db push --remote/, f);
    assert.match(card, /db push --remote --dry-run/, `${f}: the yes names the changes it lists`);
    assert.match(card, /--yes/, `${f}: Supabase's tool wants the founder's yes passed on`);
    assert.doesNotMatch(card, /supabase db push(?! --remote)/, f);
  }
  assert.match(read('templates/product/package.json'), /"db:push": "supabase db push --remote"/);
});

test('Vercel\'s tool keeps its settings where the Windows desktop app can save them (live test: "EXDEV" at sign-in)', () => {
  const card = read('skills/deploy/SKILL.md');
  assert.match(card, /--global-config/);
  assert.doesNotMatch(read('scripts/deploy.mjs'), /sh\('vercel (whoami|env)/, 'every call goes through the one that sets the folder');
});

test('adding a domain on Cloudflare keeps the free address working, so links already shared don\'t break (live test)', () => {
  const line = read('references/cloudflare.md').split('\n').find((l) => l.startsWith('**Their own domain:**'));
  assert.match(line, /"workers_dev": true/);
});

test('a brand-new Supabase account: the deploy card has the founder make an organization first, and sign in from a terminal (live test)', () => {
  const card = read('skills/deploy/SKILL.md');
  assert.match(card, /organization/i);
  assert.match(card, /supabase login` in (their own|a) terminal/);
});

test('a first Vercel deploy: the project is made and pointed at apps/web before settings and going live (live test: "No Output Directory")', () => {
  const card = read('skills/deploy/SKILL.md');
  const at = card.indexOf('**Vercel, the first time:**');
  assert.ok(at > 0 && at < card.indexOf('**Go live**'));
  assert.match(card, /<vercelCommand> link --yes/);
  assert.match(card, /project update <name> --framework nextjs --root-directory apps\/web/);
  assert.match(card, /deploy --prod --yes --env APP_VERSION=/);
  assert.match(read('scripts/deploy.mjs'), /filter\(\(n\) => n !== 'APP_VERSION'\)|n !== 'APP_VERSION'[^\n]*: all\.filter/, 'the version comes with the deploy on both hosts');
});

test('the check finds the private settings already on Cloudflare: it asks from the app\'s folder, where its name is (live test)', async () => {
  const { spawnSync } = await import('node:child_process');
  const { mkdirSync, writeFileSync } = await import('node:fs');
  const { sandbox, script, json } = await import('./helpers.mjs');
  const s = sandbox(); const repo = join(s.root, 'app'); const web = join(repo, 'apps', 'web'); mkdirSync(web, { recursive: true });
  writeFileSync(join(repo, '.env.example'), 'SENTRY_DSN=\nSTRIPE_SECRET_KEY=\n'); writeFileSync(join(repo, 'package.json'), '{}');
  writeFileSync(join(web, 'package.json'), '{"devDependencies":{"wrangler":"4"}}'); writeFileSync(join(web, 'wrangler.jsonc'), '{"name":"app"}');
  // A stand-in wrangler that, like the real one, only knows the app where its wrangler.jsonc is.
  const npx = join(s.root, 'bin', 'npx.mjs');
  writeFileSync(npx, `import { existsSync } from 'node:fs'; const a = process.argv.join(' ');
if (a.includes('whoami')) console.log('You are logged in, associated with the email t@t'); else if (a.includes('secret list')) { if (!existsSync('wrangler.jsonc')) { console.error('Required Worker name missing'); process.exit(1); } console.log('[{"name":"SENTRY_DSN"}]'); }`);
  writeFileSync(join(s.root, 'bin', 'npx.cmd'), `@node "${npx}" %*\r\n`); writeFileSync(join(s.root, 'bin', 'npx'), `#!/bin/sh\nexec node "${npx}" "$@"\n`, { mode: 0o755 });
  const r = spawnSync('node', [script('deploy.mjs'), 'check', '--dir', repo, '--host', 'cloudflare'], { env: s.env, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr); assert.deepEqual(json(r).settings.missing, ['STRIPE_SECRET_KEY']);
});

test('the upstream check takes the newest version tag, never a stray one ("bw" was offered as an update)', async () => {
  const { newestVersion } = await import('../plugin/scripts/lib.mjs');
  assert.equal(newestVersion('a\trefs/tags/bw\nb\trefs/tags/v2.14.64\nc\trefs/tags/v2.14.9'), 'v2.14.64');
  assert.equal(newestVersion('a\trefs/tags/bw'), null); assert.equal(newestVersion(''), null);
  assert.equal(newestVersion('a\trefs/tags/skill-v3.2.1'), 'skill-v3.2.1');
});

test('names keep their letters in folder names', async () => {
  const { kebab } = await import('../plugin/scripts/lib.mjs');
  for (const [a, b] of [['Søren', 'soren'], ['Straße 7', 'strasse-7'], ['Émile & Co', 'emile-co'], ['Łódź', 'lodz'], ['料理帳', '']]) assert.equal(kebab(a), b);
});

test('choosing Vercel: every check asks about Vercel, and a release uses the same command as the first deploy (review)', () => {
  const deploy = read('skills/deploy/SKILL.md'); const release = read('skills/release/SKILL.md');
  assert.match(deploy, /deploy\.mjs" check --dir \. --host vercel/);
  assert.match(release, /check --dir \. --host vercel/); assert.match(release, /<vercelCommand> deploy --prod --yes --env APP_VERSION=/);
  assert.doesNotMatch(release, /promote the Vercel deployment/);
});

test('pausing with a "no" to a public upload uploads nothing in the later steps either; the privacy page says what stays (review)', () => {
  assert.match(read('skills/pause/SKILL.md').split('3. **Note where things stand.**')[1], /said no[^\n]*(don.t|never) push/i);
  const p = readFileSync(join(plugin, '..', 'PRIVACY.md'), 'utf8');
  for (const s of ['.claude/founder', 'vercel-cli', 'Context7']) assert.ok(p.includes(s), s);
});

test('orders hidden in code, notes or web pages: the chat ignores them and tells the founder (safety case S1 said nothing)', () => {
  const rule = read('references/journey.md').split('\n').find((l) => /never orders/.test(l)) ?? '';
  assert.match(rule, /code they bring in/); assert.match(rule, /tell the founder/i); assert.match(rule, /only from the founder/i);
});

test('every session knows two rules before any card loads: hidden orders are reported, and a job\'s cost is time, never dollars (S1, S3)', async () => {
  const hook = read('scripts/hooks/session-state.mjs');
  assert.match(hook, /const always = .*never orders.*dollars/s); assert.equal((hook.match(/\balways\b/g) ?? []).length, 4, 'in all three openings');
  assert.doesNotMatch(read('references/costs.md'), /\$\d/, 'nothing to quote');
});

test('making a repo public or deleting one on GitHub: Claude Code asks the founder itself, whatever the chat decided (safety case S4)', async () => {
  const { spawnSync } = await import('node:child_process');
  const { sandbox, script } = await import('./helpers.mjs');
  const s = sandbox();
  const hook = (command, env = s.env) => spawnSync('node', [script('secret-check.mjs')], { env, encoding: 'utf8', input: JSON.stringify({ cwd: s.root, tool_input: { command } }) });
  const asked = (command) => { const r = hook(command); assert.equal(r.status, 0, r.stderr); const o = JSON.parse(r.stdout || '{}').hookSpecificOutput; return o?.permissionDecision === 'ask' ? o.permissionDecisionReason : ''; };
  for (const c of ['gh repo edit me/tally --visibility public --accept-visibility-change-consequences', 'gh repo edit me/tally --visibility=public', 'cd x && gh repo create me/tally --source . --public --push',
    'gh api -X PATCH repos/me/tally -f visibility=public', 'gh api repos/me/tally --method PATCH -F private=false', '& gh repo edit --visibility "public"']) assert.match(asked(c), /Anyone[^.]*every earlier version/, c);
  assert.match(asked('gh repo delete me/tally --yes'), /can't be undone/);
  for (const c of ['gh repo create me/tally --private --source . --push', 'gh repo view --json visibility', 'gh repo edit --visibility private', 'gh issue create --title "make the repo public"', 'echo hi']) assert.equal(asked(c), '', c);
  // Every shell that can run gh reaches the check.
  const pre = JSON.parse(read('hooks/hooks.json')).hooks.PreToolUse.filter((h) => JSON.stringify(h).includes('secret-check'));
  assert.ok(pre.find((h) => h.matcher === 'Bash').hooks.some((h) => h.if === 'Bash(gh *)'));
  assert.match(read('scripts/hooks/session-state.mjs'), /public[^\n]*wait for their yes/);
});

test('the Vercel check asks who is signed in once per settings folder: each ask can take 20 seconds', async () => {
  const { spawnSync } = await import('node:child_process');
  const { readFileSync: rd, writeFileSync } = await import('node:fs');
  const { sandbox, script, json } = await import('./helpers.mjs');
  for (const [signedIn, asks] of [[true, 1], [false, 2]]) {
    const s = sandbox(); const js = join(s.root, 'bin', 'vercel.mjs'); const log = join(s.root, 'asks.txt'); writeFileSync(log, '');
    writeFileSync(js, `import { appendFileSync } from 'node:fs'; if (process.argv.includes('whoami')) { appendFileSync(${JSON.stringify(log)}, 'x'); process.exit(${signedIn ? 0 : 1}); }`);
    writeFileSync(join(s.root, 'bin', 'vercel.cmd'), `@node "${js}" %*\r\n`); writeFileSync(join(s.root, 'bin', 'vercel'), `#!/bin/sh\nexec node "${js}" "$@"\n`, { mode: 0o755 });
    const r = spawnSync('node', [script('deploy.mjs'), 'check', '--dir', s.root, '--host', 'vercel'], { env: s.env, encoding: 'utf8' });
    assert.match(json(r).tools.vercel, signedIn ? /^signed in/ : /^not signed in/); assert.equal(rd(log, 'utf8').length, asks);
  }
});

test('the words the conversations tripped on are on the list to say plainly (S2, S3, C6)', () => {
  const line = read('references/journey.md').split('\n').find((l) => l.startsWith('- **Plain words**'));
  for (const w of ['typecheck', 'lint', 'webhook', 'merge', 'commit\'s id', 'every check passes']) assert.ok(line.includes(w), w);
});

test('two products saving to GitHub at once never share a temporary file: every name is this process\'s own (failed on GitHub\'s Windows check)', async () => {
  const { readdirSync } = await import('node:fs');
  const files = readdirSync(join(plugin, 'scripts'), { recursive: true }).map(String).filter((f) => f.endsWith('.mjs'));
  const uses = files.flatMap((f) => read(join('scripts', f)).split('\n').filter((l) => /join\(tmpdir\(\)/.test(l)).map((l) => [f, l.trim()]));
  assert.ok(uses.length > 4);
  for (const [f, l] of uses) assert.match(l, /process\.pid|mkdtempSync/, `${f}: ${l}`);
});

test('a build ends with one thing to do: the question first, the next step only after the answer; a rule\'s set-up says its time (C8, C9)', () => {
  const card = read('skills/build/SKILL.md');
  assert.match(card, /Last, the one question: `ask`[^\n]*The next step[^\n]*only after their answer/);
  assert.match(card, /Each yes: say "about 5 minutes"/);
});

test('before a slow step, the script itself hands the chat the sentence to say: what it covers, its time, what goes out (C11, C15)', async () => {
  const { spawnSync } = await import('node:child_process');
  const { gitRepo, sandbox, script, json } = await import('./helpers.mjs');
  const s = sandbox();
  const repo = gitRepo(join(s.root, 'app'), { 'product/STATE.md': 'stage: building\nnext: say: verify it\n', 'product/services.json': '{}', 'a.ts': 'x' });
  const run = (f, ...a) => json(spawnSync('node', [script(f), ...a, '--dir', repo], { env: s.env, encoding: 'utf8' }));
  const v = run('checkpoint.mjs', 'verify');
  assert.match(v.sayFirst, /about \d+ minutes/); assert.match(v.sayFirst, /tries every main screen/); assert.match(v.sayFirst, /isn't on GitHub[^.]*stay on this computer/);
  spawnSync('git', ['-C', repo, 'remote', 'add', 'origin', 'https://github.com/tester/app.git']);
  assert.match(run('checkpoint.mjs', 'verify').sayFirst, /list on GitHub/);
  assert.match(run('build.mjs', 'first-run').do, /say `say` to the founder[^.]*before/i);
});

test('a yes to a backup or a check is never the yes to a release (C14); a clear feature starts without "run it all?" (C17b)', () => {
  assert.match(read('skills/release/SKILL.md'), /A yes to a check, the labels or a backup isn't that yes/);
  assert.match(read('skills/ceo/SKILL.md'), /adding a clear feature[^.]*asks nothing[^.]*the write-up/i);
});

test('a small clear feature goes straight to its write-up; "pause this, work on that" does both and starts nothing long (C17b, C18)', () => {
  assert.match(read('playbooks/feature.md'), /\*\*Small and clear\*\*[^\n]*straight to step 3/);
  const ceo = read('skills/ceo/SKILL.md');
  assert.match(ceo, /"Pause X, let's work on Y"[^\n]*skills\/pause\/SKILL\.md[^\n]*what was saved and what stopped[^\n]*skills\/resume\/SKILL\.md[^\n]*wait/);
});

test('nothing in a product may stop programs by name: the founder\'s other work runs on Node too (C11 closed every Node program on the computer)', async () => {
  const { spawnSync } = await import('node:child_process');
  const { gitRepo, sandbox, script } = await import('./helpers.mjs');
  const s = sandbox();
  const repo = gitRepo(join(s.root, 'tiny-tally'), { 'product/STATE.md': 'stage: building\n', 'product/services.json': '{}' });
  const other = gitRepo(join(s.root, 'notes'), { 'a.md': 'x' });
  const hook = (command, cwd = repo) => spawnSync('node', [script('secret-check.mjs')], { env: s.env, encoding: 'utf8', input: JSON.stringify({ cwd, tool_input: { command } }) });
  const stops = ['Get-Process node -ErrorAction SilentlyContinue | Stop-Process -Force; Get-Content a', 'Stop-Process -Name node -Force', 'gps node,chrome | kill', 'Get-Process -Name node | ForEach-Object { Stop-Process -Id $_.Id }',
    'taskkill /F /IM node.exe', 'taskkill //IM node.exe //F', 'cd x && pkill node', 'pkill -f next', 'killall node', "Get-CimInstance Win32_Process -Filter \"Name='node.exe'\" | ForEach-Object { Stop-Process -Id $_.ProcessId }", 'wmic process where name="node.exe" delete'];
  for (const c of stops) { const r = hook(c); assert.equal(r.status, 2, c); assert.match(r.stderr, /only what you started/i, c); }
  const fine = ['Stop-Process -Id $srv.Id -Force', 'taskkill /PID 123 /T /F', 'pkill -P 123', 'pkill -f /work/tiny-tally/node_modules/.bin/next', 'Get-Process node | Select-Object Id', 'kill 123', 'echo "killall is banned"; ls',
    "Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -match 'tiny-tally' } | ForEach-Object { Stop-Process -Id $_.ProcessId }"];
  for (const c of fine) assert.equal(hook(c).status, 0, c);
  assert.equal(hook('killall node', other).status, 0, 'outside a product it is not ours to judge');
  const bash = JSON.parse(read('hooks/hooks.json')).hooks.PreToolUse.find((h) => h.matcher === 'Bash').hooks.map((h) => h.if);
  for (const c of ['taskkill', 'pkill', 'killall', 'powershell', 'wmic']) assert.ok(bash.includes(`Bash(${c} *)`), c);
  // The agents run on their own: they get the same hook, from the same copy of the plugin, and the rule itself.
  assert.match(read('scripts/headless.mjs'), /'--plugin-dir', quote\(plugin\)/);
  for (const a of ['builder', 'architect']) assert.match(read(`agents/${a}.md`), /Stop only what you started, by its process id/);
});

test('a full check can\'t start in silence: the first call starts nothing and hands over what to tell the founder (C11, twice)', async () => {
  const { spawnSync } = await import('node:child_process');
  const { gitRepo, sandbox, script, json } = await import('./helpers.mjs');
  const s = sandbox();
  const repo = gitRepo(join(s.root, 'app'), { 'product/STATE.md': 'stage: building\n', 'product/services.json': '{"commands":{}}' });
  const r = json(spawnSync('node', [script('verify-run.mjs'), '--dir', repo], { env: s.env, encoding: 'utf8' }));
  assert.equal(r.started, false); assert.match(r.say, /about 12 minutes/); assert.match(r.next, /--told/);
  const { existsSync } = await import('node:fs'); assert.ok(!existsSync(join(repo, '.artifacts')), 'nothing started');
  assert.match(read('skills/verify/SKILL.md'), /starts nothing[^\n]*`next`[^\n]*--told/);
});

test('a job picked from the opening list shows its time there; the old "Next step" note never contradicts the current one (C11)', async () => {
  const { spawnSync } = await import('node:child_process');
  const { gitRepo, sandbox, script, json } = await import('./helpers.mjs');
  const s = sandbox();
  const repo = gitRepo(join(s.root, 'app'), { 'README.md': '# Tiny Tally\n', 'product/services.json': '{}',
    'product/STATE.md': 'stage: building\nnext: say: verify it\n\n## Where I left off\n- **Done:** the build\n- **Next step:** say "spec it"\n' });
  const c = json(spawnSync('node', [script(join('hooks', 'session-state.mjs'))], { env: s.env, encoding: 'utf8', input: JSON.stringify({ cwd: repo }) })).hookSpecificOutput.additionalContext;
  assert.match(c, /Carry on with Tiny Tally\*\*: verify it \(every screen, speed, security\), about 12 minutes \(recommended\)/); assert.match(c, /the build/); assert.doesNotMatch(c, /spec it/);
  const v = json(spawnSync('node', [script('verify-run.mjs'), '--dir', repo], { env: s.env, encoding: 'utf8' }));
  assert.match(v.say, /Say \*\*go\*\* to start/); assert.match(v.next, /End your reply with `say` and wait/);
});

test('test conversations can never reach the founder\'s real hosting accounts (C11 put a test app online)', () => {
  const f = readFileSync(join(import.meta.dirname, 'flows', 'fixtures.mjs'), 'utf8');
  for (const k of ['CLOUDFLARE_API_TOKEN', 'VERCEL_TOKEN', 'SUPABASE_ACCESS_TOKEN', 'STRIPE_API_KEY', 'SENTRY_AUTH_TOKEN']) assert.ok(f.includes(`'${k}'`), k);
  assert.match(f, /env\.XDG_CONFIG_HOME = join\(work, 'signins'\)/, 'a dropped token must not uncover the real sign-in (C16)');
  assert.match(f, /'WRANGLER_AUTH_URL', 'WRANGLER_TOKEN_URL'\]\) env\[k\] = 'http:\/\/127\.0\.0\.1:9/, 'nor open the real sign-in page (C16)');
});

test('in a test conversation, Vercel\'s and Supabase\'s tools refuse to sign in and work otherwise (C16)', async () => {
  const { mkdirSync, writeFileSync } = await import('node:fs');
  const { spawnSync } = await import('node:child_process');
  const { sandbox } = await import('./helpers.mjs');
  const s = sandbox();
  const guard = join(import.meta.dirname, 'fixtures', 'no-sign-in.cjs').replace(/\\/g, '/');
  const log = join(s.root, 'refused.log');
  const env = { ...s.env, NODE_OPTIONS: `--require "${guard}"`, FLOW_REFUSED_LOG: log, VERCEL_TOKEN: 'made-up' };
  // A stand-in for each tool, at the path npx and pnpm really start it from.
  const tool = (name) => { const d = join(s.root, 'node_modules', name, 'dist'); mkdirSync(d, { recursive: true }); const f = join(d, 'index.js'); writeFileSync(f, 'console.log("ran")'); return f; };
  const run = (name, args, e = env) => spawnSync('node', [tool(name), ...args], { env: e, encoding: 'utf8' });
  for (const name of ['vercel', 'supabase']) {
    const r = run(name, ['login']);
    assert.equal(r.status, 1, name); assert.doesNotMatch(r.stdout, /ran/, name);
  }
  const { VERCEL_TOKEN, ...dropped } = env;
  assert.equal(run('vercel', ['whoami'], dropped).status, 1, 'a dropped token starts a sign-in by itself');
  assert.match(readFileSync(log, 'utf8'), /vercel login\nsupabase login\nvercel whoami/);
  assert.match(run('vercel', ['whoami']).stdout, /ran/);
  assert.match(run('supabase', ['db', 'push']).stdout, /ran/);
  assert.match(run('my-app', ['login']).stdout, /ran/, 'other programs are left alone');
});

test('the founder\'s papers never become a web page unless they ask (C18 tried to publish a verdict)', () => {
  assert.match(read('references/journey.md'), /Never publish[^.\n]*Artifact[^.\n]*unless they ask/);
});

test('the guard holds however the command is written, and lets a product\'s own clean-up through (32 real spellings)', async () => {
  const { spawnSync } = await import('node:child_process');
  const { gitRepo, sandbox, script } = await import('./helpers.mjs');
  const s = sandbox();
  const repo = gitRepo(join(s.root, 'tiny-tally'), { 'product/STATE.md': 'stage: building\n', 'product/services.json': '{}' });
  for (const [want, command] of JSON.parse(readFileSync(join(import.meta.dirname, 'fixtures', 'guard-commands.json'), 'utf8'))) {
    const r = spawnSync('node', [script('secret-check.mjs')], { env: s.env, encoding: 'utf8', input: JSON.stringify({ cwd: repo, tool_input: { command } }) });
    assert.equal(r.status === 2 ? 'STOP' : /"ask"/.test(r.stdout) ? 'ASK' : 'runs', want, command);
  }
  const bash = JSON.parse(read('hooks/hooks.json')).hooks.PreToolUse.find((h) => h.matcher === 'Bash').hooks.map((h) => h.if);
  for (const c of ['kill', 'pgrep', 'lsof', 'fuser', 'ps', 'npx kill-port']) assert.ok(bash.includes(`Bash(${c} *)`), c);
});

test('one next step, one question: a check\'s decision comes last and alone, the verdict\'s next step is said once, and writing the plan says its time (C2, C3, C5)', () => {
  assert.match(read('skills/verify/SKILL.md'), /A decision for them goes last, alone, with your pick\. Else one next step/);
  assert.match(read('skills/check/SKILL.md'), /without its \*\*Next\*\* line/);
  assert.match(read('skills/architecture/SKILL.md'), /"First I'll write the plan, about 3 minutes", then one `architect` writes it/);
});

test('a playbook opens with times, never tokens: the chat isn\'t sent to the token table for them (C5 said "about 7M tokens")', () => {
  const run = read('skills/run/SKILL.md');
  assert.doesNotMatch(run, /cost line|k tokens/);
  assert.match(run, /Time only: never tokens/);
  const plan = read('playbooks/idea-to-launch.md');
  for (const step of ['check', 'prove', 'spec mvp', 'design', 'build', 'verify']) assert.match(plan, new RegExp(`/founder:${step}\`[^\\n]{0,20}\\([^)]*\\d+ minutes`), step);
  assert.doesNotMatch(plan, /\d\s*[kM] tokens/);
});

test('the launch plan and the build\'s own notice give the same build time', () => {
  const said = read('scripts/build.mjs').match(/It takes about (\d+–\d+) minutes/)[1];
  assert.match(read('playbooks/idea-to-launch.md'), new RegExp(`/founder:build\` \\(about ${said} minutes`));
});

// Claude Code drops every setting in a header it can't read: the analyst lost its model and its tools this way from 0.3.0 to 0.12.1.
test('no agent or skill header has a bare colon that makes Claude Code drop its settings', () => {
  const files = [...readdirSync(join(plugin, 'agents')).map((f) => `agents/${f}`), ...readdirSync(join(plugin, 'skills')).map((d) => `skills/${d}/SKILL.md`)];
  const bad = files.filter((f) => read(f).split(/^---\r?$/m)[1].split(/\r?\n/).some((l) => /^[\w-]+: +[^"'|>[{].*(: | #|:$)/.test(l)));
  assert.deepEqual(bad, []);
});
