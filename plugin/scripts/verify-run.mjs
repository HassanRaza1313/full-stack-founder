#!/usr/bin/env node
// Verify, headless, like the build runner: decides the scope, runs every scripted check (verify.mjs) and the
// who-sees-what test, then starts the QA (builder) and security (architect) agents at once with claude -p, waits for
// both (waiting out usage limits), and replies once, in JSON. The chat keeps only that reply.
//   node verify-run.mjs [--dir .] [--full]   → { started: false, say, next }: what to tell the founder first
//   node verify-run.mjs --told [--dir .] [--full] [--wait-hours 6] [--only|--skip <steps>, passed to verify.mjs]
//   → { scope, base, scripts: { ok, failed }, access, agents: [{ agent, ok, says }], reports, spent }
//   node verify-run.mjs scope [--dir .] [--full]   → { scope, base, why } only
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { headless } from './headless.mjs';
import { fail, isDesignTokens, parseArgs, productBin, startApp } from './lib.mjs';

const args = parseArgs();
const dir = resolve(args.dir ?? '.');
const plugin = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const sh = (line) => { const r = spawnSync(line, { cwd: dir, shell: true, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }); return { code: r.status ?? 1, out: `${r.stdout ?? ''}${r.stderr ?? ''}`, stdout: (r.stdout ?? '').trim() }; };
const date = new Date().toLocaleDateString('en-CA');
const SENSITIVE = /auth|login|session|password|payment|billing|checkout|stripe|webhook|migration|polic|rls|secret|token|permission|admin|access\.test/i;

/** Full or changes only, by verify's rules: first run, sensitive changes, or the last full check over 30 days or 5 releases old. */
function scope() {
  if (args.full) return { scope: 'full', base: '', why: 'asked for a full check' };
  const audits = ['audits', 'product/audits'].map((d) => join(dir, d)).filter((d) => existsSync(d));
  const full = audits.flatMap((d) => readdirSync(d).filter((f) => /^security-\d{4}-\d\d-\d\d\.md$/.test(f)).map((f) => join(d, f)))
    .filter((f) => /^scope:\s*full/m.test(readFileSync(f, 'utf8'))).sort().pop();
  if (!full) return { scope: 'full', base: '', why: 'the first full check' };
  const base = sh(`git log -1 --format=%H -- "${full.slice(dir.length + 1).replace(/\\/g, '/')}"`).stdout;
  if (!base) return { scope: 'full', base: '', why: 'the last full check isn\'t committed' };
  const days = (Date.now() - Date.parse(full.match(/(\d{4}-\d\d-\d\d)\.md$/)[1])) / 86_400_000;
  if (days > 30) return { scope: 'full', base, why: `the last full check is ${Math.floor(days)} days old` };
  const releases = sh(`git tag --contains ${base}`).stdout.split(/\r?\n/).filter(Boolean).length;
  if (releases >= 5) return { scope: 'full', base, why: `${releases} releases since the last full check` };
  const touched = sh(`git diff --name-only ${base} HEAD`).stdout.split(/\r?\n/).filter((f) => SENSITIVE.test(f) && !isDesignTokens(f));
  if (touched.length) return { scope: 'full', base, why: `changes to sign-in, payments, data or access (${touched.slice(0, 3).join(', ')})` };
  return { scope: 'changes', base, why: 'only what changed since the last full check' };
}

const s = scope();
if (args._[0] === 'scope') { console.log(JSON.stringify(s, null, 1)); process.exit(0); }

// A check that takes minutes never starts in silence: twice the chat skipped the card's "say the time first" (C11). So
// the first call starts nothing and hands over the words; a narrow re-run (--only) is quick and just runs.
if (!args.told && !args.only) {
  const c = spawnSync(process.execPath, [join(plugin, 'scripts', 'checkpoint.mjs'), 'verify', '--dir', dir], { encoding: 'utf8' });
  let say = ''; try { const j = JSON.parse(c.stdout); if ((j.recommend === 'full') === (s.scope === 'full')) say = j.sayFirst ?? ''; } catch { /* the plain words below */ }
  console.log(JSON.stringify({ started: false, say: `${say || 'Checking the app: it tries every main screen like a customer would, then looks at speed, accessibility and security. It takes about 12 minutes (an estimate).'}\n\nSay **go** to start.`,
    next: 'Nothing has started. End your reply with `say` and wait; on their go, run the same command again with --told. Only if they already chose this check knowing its time (from a list that showed it, or in a release): run it with --told now.' }, null, 1));
  process.exit(0);
}

const folder = join(dir, '.artifacts', date, 'verify-run');
mkdirSync(folder, { recursive: true });
writeFileSync(join(folder, 'runner.pid'), String(process.pid)); // so pausing the product can stop a check still running
const agents = headless({ plugin, folder, cwd: dir });
if (!agents.available()) fail(`The ${agents.claude} CLI isn't on PATH: run the verify card's steps in the chat instead.`);

// 1. Every scripted check, one call.
const narrow = ['only', 'skip'].filter((k) => args[k]).map((k) => ` --${k} ${args[k]}`).join('');
// The attack scan (ZAP) scans the running app: start it when Docker is here and the scan is asked for, stop it after.
// An app that won't start is no reason to stop: verify.mjs says why the scan didn't run.
const listed = (k) => String(args[k] ?? '').split(',').includes('zap');
const engine = sh('docker info').code === 0; // the engine running, not just installed
const scan = (!args.only || listed('only')) && !listed('skip') && engine;
// The advisors, the who-sees-what test and QA need the product's database: started here when it's off, and stopped at
// the end only if this started it. (The chat didn't start it, so none of the database checks had run.)
const supabase = `${productBin(dir, 'supabase')}`;
const needsDb = existsSync(join(dir, 'supabase')) && engine && (!args.only || /advisors|zap/.test(String(args.only)));
const dbUp = () => sh(`${supabase} status`).code === 0;
const startedDb = needsDb && !dbUp() && sh(`${supabase} start`).code === 0;
if (startedDb) process.on('exit', () => sh(`${supabase} stop`));
// A database that was here already doesn't get newer tables by starting: checked without them, an open table passed.
if (needsDb) sh(`${supabase} migration up --local`);
const app = scan ? await startApp(dir).catch(() => null) : null;
const v = sh(`"${process.execPath}" "${join(plugin, 'scripts', 'verify.mjs')}" --dir .${narrow}`);
app?.stop();
let summary = {}; try { summary = JSON.parse(v.stdout.slice(v.stdout.indexOf('{'))); } catch { summary = { ok: false, failed: ['verify.mjs'], tail: v.out.slice(-800) }; }
// 2. Who sees what (a Supabase database with its access test).
let access = 'not run: no supabase/tests/access.test.sql';
if (existsSync(join(dir, 'supabase', 'tests', 'access.test.sql'))) {
  // Setup installs the Supabase CLI inside the product (a dev package), not system-wide: run that copy first.
  const t = sh(`${productBin(dir, 'supabase')} test db`);
  access = /command not found|not recognized/i.test(t.out) ? 'not run: the Supabase CLI isn\'t installed'
    : t.code !== 0 && /failed to connect|ECONNREFUSED|supabase start/i.test(t.out) ? 'not run: the local database isn\'t running' : t.code === 0 ? 'pass' : `FAIL (a P1): ${(t.out.split(/\r?\n/).filter((l) => /^#|ERROR:/.test(l)).slice(0, 12).join(' | ') || t.out.trim().split(/\r?\n/).slice(-5).join(' | '))}`;
}
// 3. QA and security at once.
const briefs = join(plugin, 'skills', 'verify', 'briefs');
const given = `Scope: ${s.scope}${s.base ? ` (base commit ${s.base})` : ''}. The scripted checks already ran: .artifacts/${date}/verify/summary.json (don't run them again).`;
const startedAt = new Date().toISOString(); // the day's log also holds earlier runs: report only this one's cost
const done = await agents.all([
  { agent: 'builder', brief: join(briefs, 'qa.md'), task: given },
  { agent: 'architect', brief: join(briefs, 'security.md'), task: `${given} Who sees what: ${access}.` },
], 'verify', Number(args['wait-hours'] ?? 6));
if (done.error) fail(done.error);
const reports = ['audits', 'product/audits'].flatMap((d) => [`${d}/qa-${date}.md`, `${d}/security-${date}.md`]).filter((f) => existsSync(join(dir, f)));
console.log(JSON.stringify({ ...s, scripts: { ok: summary.ok, failed: summary.failed ?? [], notRun: summary.notRun ?? [], debt: (summary.debt ?? []).length },
  access, agents: done.entries.map((e) => ({ agent: e.agent, ok: e.ok, says: e.says })), reports, spent: agents.spent(startedAt) }, null, 1));
