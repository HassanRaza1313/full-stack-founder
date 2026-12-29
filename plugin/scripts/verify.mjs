#!/usr/bin/env node
// Every scripted check verify needs, in one call, so the chat spends one turn instead of fifteen: the product's own
// check, typecheck, build and audit commands (from services.json), the tests (env.mjs test), garbled text
// (env.mjs text), gitleaks over the full history, Semgrep, Supabase's security advisors and OWASP ZAP's baseline scan of
// the running app (in Docker). Full logs go to .artifacts/<date>/verify/; the chat
// gets one short JSON summary.
//   node verify.mjs [--dir .] [--skip build,semgrep] [--only test,text]
// `debt` lists the code's `shortcut:` comments (known, deliberate shortcuts) for the QA summary.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs, productBin, readServices } from './lib.mjs';
import { anotherApp, notThisApp } from './ports.mjs';

// Python tools (Semgrep) write files in UTF-8, not the Windows code page, so every reader can parse them.
process.env.PYTHONUTF8 = '1';

const args = parseArgs();
const dir = resolve(args.dir ?? '.');
const here = dirname(fileURLToPath(import.meta.url));
const services = readServices(dir);
const commands = services.commands ?? {};
const date = new Date().toLocaleDateString('en-CA');
const out = join(dir, '.artifacts', date, 'verify');
mkdirSync(out, { recursive: true });
const list = (v) => (typeof v === 'string' ? new Set(v.split(',').map((s) => s.trim())) : null);
const skip = list(args.skip) ?? new Set(); const only = list(args.only);
const has = (cmd) => spawnSync(process.platform === 'win32' ? 'where' : 'which', [cmd], { stdio: 'ignore' }).status === 0;
const strip = (s) => s.replace(/\x1b\[[0-9;]*m/g, '');

// Extra folders to put first on PATH for the checks (Semgrep's scripts folder, when it isn't on PATH already).
const extraPath = [];
function sh(line, { timeoutMin = 15 } = {}) {
  const t = Date.now();
  const key = Object.keys(process.env).find((k) => k.toLowerCase() === 'path') ?? 'PATH';
  const env = { ...process.env, NEXT_TELEMETRY_DISABLED: '1', CI: '1', [key]: [...extraPath, process.env[key]].filter(Boolean).join(process.platform === 'win32' ? ';' : ':') };
  const r = spawnSync(line, { cwd: dir, shell: true, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, timeout: timeoutMin * 60 * 1000, env });
  return { status: r.status ?? 1, out: strip(r.stdout ?? ''), all: strip(`${r.stdout ?? ''}${r.stderr ?? ''}`), ms: Date.now() - t, timedOut: r.error?.code === 'ETIMEDOUT' };
}
const tail = (s, n = 4) => s.trim().split(/\r?\n/).filter(Boolean).slice(-n).map((l) => l.slice(0, 160));
// Semgrep installed with pip --user lands in a scripts folder that is often not on PATH: look there too.
function semgrepCmd() {
  if (has('semgrep')) return 'semgrep';
  for (const py of ['python', 'python3', 'py']) {
    const r = spawnSync(py, ['-c', "import sysconfig, os; print(sysconfig.get_path('scripts', os.name + '_user'))"], { encoding: 'utf8' });
    const scripts = r.status === 0 ? r.stdout.trim() : '';
    const exe = scripts && [join(scripts, 'semgrep.exe'), join(scripts, 'semgrep')].find((f) => existsSync(f));
    // semgrep starts its helper (pysemgrep) by name, so its folder goes on PATH as well.
    if (exe) { extraPath.push(scripts); return `"${exe}"`; }
  }
  return null;
}

const steps = [
  ['check', () => commands.check],
  ['typecheck', () => commands.typecheck],
  // The lint ratchet (products from the template): no rule may have more problems than its baseline.
  ['ratchet', () => (existsSync(join(dir, '.biome', 'ratchet.mjs')) ? 'node .biome/ratchet.mjs' : null)],
  ['build', () => commands.build],
  ['test', () => `node "${join(here, 'env.mjs')}" test --dir .`, (r) => { try { const j = JSON.parse(r.all.slice(r.all.indexOf('{'))); return { passed: j.passed, failed: j.failed, failing: j.failing }; } catch { return {}; } }],
  ['text', () => `node "${join(here, 'env.mjs')}" text --dir .`, (r) => { try { const j = JSON.parse(r.all.slice(r.all.indexOf('{'))); return { garbled: j.count, files: [...new Set(j.garbled.map((g) => g.split(':')[0]))] }; } catch { return {}; } }],
  ['gitleaks', () => (has('gitleaks') ? `gitleaks detect --redact --no-banner --report-format json --report-path "${join(out, 'gitleaks.json')}"` : null),
    () => { try { return { findings: JSON.parse(readFileSync(join(out, 'gitleaks.json'), 'utf8')).length }; } catch { return {}; } }],
  ['semgrep', () => {
    const semgrep = semgrepCmd();
    if (!semgrep) return null;
    const pkg = (() => { try { return readFileSync(join(dir, 'package.json'), 'utf8') + (existsSync(join(dir, 'apps', 'web', 'package.json')) ? readFileSync(join(dir, 'apps', 'web', 'package.json'), 'utf8') : ''); } catch { return ''; } })();
    const extra = [/"next"/.test(pkg) && 'p/nextjs', /"react"/.test(pkg) && 'p/react', /"express"/.test(pkg) && 'p/express',
      existsSync(join(dir, 'manage.py')) && 'p/django', /flask/i.test(existsSync(join(dir, 'requirements.txt')) ? readFileSync(join(dir, 'requirements.txt'), 'utf8') : '') && 'p/flask'].filter(Boolean);
    return `${semgrep} scan --config p/owasp-top-ten --config p/secrets ${extra.map((c) => `--config ${c}`).join(' ')} --metrics=off --quiet --json -o "${join(out, 'semgrep.json')}"`;
  }, () => { try { const j = JSON.parse(readFileSync(join(out, 'semgrep.json'), 'utf8')); const by = {}; for (const f of j.results ?? []) by[f.extra?.severity ?? 'INFO'] = (by[f.extra?.severity ?? 'INFO'] ?? 0) + 1; return { findings: (j.results ?? []).length, bySeverity: by }; } catch { return {}; } }],
  ['audit', () => commands.audit],
  // Supabase's own security advisors on the local database: tables without row-level security, exposed auth data.
  ['advisors', () => { const cli = productBin(dir, 'supabase'); return existsSync(join(dir, 'supabase')) && (cli !== 'supabase' || has('supabase')) ? `${cli} db advisors --type security --level warn -o json` : null; },
    (r) => { if (!r.out.trim() && /no issues found/i.test(r.all)) return { findings: 0, errors: 0 }; try { const j = JSON.parse(r.out.slice(r.out.search(/[[{]/))); const list = Array.isArray(j) ? j : j.lints ?? j.advisors ?? []; return { findings: list.length, errors: list.filter((x) => /error/i.test(x.level ?? '')).length }; } catch { return {}; } }],
  // OWASP ZAP's baseline scan of the running app (headers, cookies, CSP, session flags), in Docker, reaching the app
  // on this computer through host.docker.internal.
  ['zap', () => {
    if (!appUp || docker !== 'up') return null;
    const target = commands.url.replace(/\/\/(localhost|127\.0\.0\.1)\b/, '//host.docker.internal');
    return `docker run --rm --add-host=host.docker.internal:host-gateway -v "${out}:/zap/wrk/:rw" ghcr.io/zaproxy/zaproxy:stable zap-baseline.py -t ${target} -J zap.json -I`;
  }, () => { try { const j = JSON.parse(readFileSync(join(out, 'zap.json'), 'utf8')); const by = { high: 0, medium: 0, low: 0 }; for (const s of j.site ?? []) for (const a of s.alerts ?? []) { const k = { 3: 'high', 2: 'medium', 1: 'low' }[a.riskcode]; if (k) by[k]++; } return { findings: by.high + by.medium + by.low, byRisk: by }; } catch { return {}; } }],
];
// The attack scan needs the app running; each step that can't run says why.
const answers = commands.url ? await fetch(commands.url).then(() => true, () => false) : false;
const other = answers ? await anotherApp(commands.url, dir) : '';
const appUp = answers && !other;
// Docker's command can be there with its engine off (Docker Desktop closed): that's "not run", never a failed scan.
const docker = !has('docker') ? 'none' : spawnSync('docker info', { shell: true, stdio: 'ignore', timeout: 20_000 }).status === 0 ? 'up' : 'off';
const whyNot = {
  ratchet: 'no lint ratchet (.biome/ratchet.mjs)', gitleaks: "gitleaks isn't installed", semgrep: "semgrep isn't installed",
  advisors: existsSync(join(dir, 'supabase')) ? "the Supabase CLI isn't installed" : 'no Supabase database',
  zap: !commands.url ? 'no web address (commands.url) to scan' : docker === 'off' ? 'Docker is installed but not running (say "Docker, a free app the attack scan runs in"): open it, then verify.mjs --only zap' : docker === 'none' ? 'Docker isn\'t installed (say "Docker, a free app the attack scan runs in")' : other ? notThisApp(commands.url, other) : `the app isn't running at ${commands.url}: start it, then verify.mjs --only zap`,
};

// No connection, or a database that isn't up, says nothing about the product: "not run" with what to do, never a failed
// check. (A two-second network drop once turned the scan's first download and the build's fonts into two failures.)
const NETWORK = /no such host|ENOTFOUND|EAI_AGAIN|ETIMEDOUT|ECONNRESET|TLS handshake timeout|issue establishing a connection|i\/o timeout|failed to do request/i;
const ZAP = 'ghcr.io/zaproxy/zaproxy:stable';
/** The scan's image, downloaded apart from the scan (about 1 GB the first time), three tries. Docker keeps what it has. */
function scanImage() {
  const here = () => sh(`docker image inspect ${ZAP}`).status === 0;
  for (let i = 0; i < 3; i++) { if (here() || sh(`docker pull -q ${ZAP}`, { timeoutMin: 30 }).status === 0) return true; Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 5000); }
  return here();
}

const results = [];
for (const [name, cmd, parse] of steps) {
  if (skip.has(name) || (only && !only.has(name))) continue;
  const line = cmd();
  if (!line) { results.push({ name, ran: false, why: whyNot[name] ?? `no "${name}" command in services.json` }); continue; }
  if (name === 'zap' && !scanImage()) { results.push({ name, ran: false, why: 'its first download (about 1 GB) didn\'t finish: check the internet connection, then verify.mjs --only zap carries on from there' }); continue; }
  const once = () => sh(line, { timeoutMin: ['build', 'semgrep', 'zap'].includes(name) ? 20 : 15 });
  let r = once();
  const offline = () => ['build', 'audit', 'semgrep'].includes(name) && r.status !== 0 && NETWORK.test(r.all);
  if (offline()) r = once();
  const log = join(out, `${name}.log`);
  writeFileSync(log, r.all);
  if (offline()) { results.push({ name, ran: false, why: `it needs the internet, which wasn't there: verify.mjs --only ${name} once it's back`, log: log.slice(dir.length + 1) }); continue; }
  if (name === 'advisors' && r.status !== 0 && /failed to connect|ECONNREFUSED|supabase start/i.test(r.all)) { results.push({ name, ran: false, why: 'the local database isn\'t running: session.mjs up supabase, then verify.mjs --only advisors', log: log.slice(dir.length + 1) }); continue; }
  // Semgrep and gitleaks exit non-zero when they find something; the findings decide, not the exit code.
  const extra = parse ? parse(r) : {};
  // Semgrep ran only if it wrote its report: a crash before scanning is a failure, not a clean result.
  // ZAP ran only if it wrote its report, and fails on a high alert; the advisors fail on an error-level finding.
  const ok = name === 'semgrep' ? extra.findings !== undefined : name === 'gitleaks' ? (extra.findings ?? 0) === 0
    : name === 'zap' ? extra.findings !== undefined && extra.byRisk.high === 0 : name === 'advisors' ? r.status === 0 && extra.errors === 0 : r.status === 0;
  results.push({ name, ran: true, ok, seconds: Math.round(r.ms / 1000), ...(r.timedOut && { timedOut: true }), ...extra, ...(!ok && { tail: tail(r.all) }), log: log.slice(dir.length + 1) });
}
const failed = results.filter((r) => r.ran && !r.ok).map((r) => r.name);
// Known shortcuts (`shortcut: <limit>, <when to upgrade>` comments): the product's deliberate debt, listed so it's seen.
const debt = spawnSync('git grep -n -I -E "shortcut: " -- ":!*.md" ":!.artifacts"', { cwd: dir, shell: true, encoding: 'utf8' }).stdout
  .split(/\r?\n/).filter(Boolean).slice(0, 20).map((l) => { const [file, line, ...rest] = l.split(':'); return { file, line: Number(line), text: rest.join(':').replace(/^.*?shortcut:\s*/, '').trim().slice(0, 120) }; });
const summary = { ok: failed.length === 0, failed, debt, notRun: results.filter((r) => !r.ran).map((r) => `${r.name}: ${r.why}`), steps: results, folder: out.slice(dir.length + 1) };
writeFileSync(join(out, 'summary.json'), JSON.stringify(summary, null, 2));
console.log(JSON.stringify(summary, null, 1));
process.exit(failed.length ? 1 : 0);
