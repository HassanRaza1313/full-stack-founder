#!/usr/bin/env node
// Every scripted check verify needs, in one call, so the chat spends one turn instead of fifteen: the product's own
// check, typecheck, build and audit commands (from services.json), the tests (env.mjs test), garbled text
// (env.mjs text), gitleaks over the full history and Semgrep. Full logs go to .artifacts/<date>/verify/; the chat
// gets one short JSON summary.
//   node verify.mjs [--dir .] [--skip build,semgrep] [--only test,text]
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs, productDir } from './lib.mjs';

const args = parseArgs();
const dir = resolve(args.dir ?? '.');
const here = dirname(fileURLToPath(import.meta.url));
const services = (() => { try { return JSON.parse(readFileSync(join(productDir(dir), 'services.json'), 'utf8')); } catch { return {}; } })();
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
  return { status: r.status ?? 1, all: strip(`${r.stdout ?? ''}${r.stderr ?? ''}`), ms: Date.now() - t, timedOut: r.error?.code === 'ETIMEDOUT' };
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
];

const results = [];
for (const [name, cmd, parse] of steps) {
  if (skip.has(name) || (only && !only.has(name))) continue;
  const line = cmd();
  if (!line) { results.push({ name, ran: false, why: name === 'gitleaks' || name === 'semgrep' ? `${name} isn't installed` : `no "${name}" command in services.json` }); continue; }
  const r = sh(line, { timeoutMin: name === 'build' || name === 'semgrep' ? 20 : 15 });
  const log = join(out, `${name}.log`);
  writeFileSync(log, r.all);
  // Semgrep and gitleaks exit non-zero when they find something; the findings decide, not the exit code.
  const extra = parse ? parse(r) : {};
  // Semgrep ran only if it wrote its report: a crash before scanning is a failure, not a clean result.
  const ok = name === 'semgrep' ? extra.findings !== undefined : name === 'gitleaks' ? (extra.findings ?? 0) === 0 : r.status === 0;
  results.push({ name, ran: true, ok, seconds: Math.round(r.ms / 1000), ...(r.timedOut && { timedOut: true }), ...extra, ...(!ok && { tail: tail(r.all) }), log: log.slice(dir.length + 1) });
}
const failed = results.filter((r) => r.ran && !r.ok).map((r) => r.name);
const summary = { ok: failed.length === 0, failed, notRun: results.filter((r) => !r.ran).map((r) => `${r.name}: ${r.why}`), steps: results, folder: out.slice(dir.length + 1) };
writeFileSync(join(out, 'summary.json'), JSON.stringify(summary, null, 2));
console.log(JSON.stringify(summary, null, 1));
process.exit(failed.length ? 1 : 0);
