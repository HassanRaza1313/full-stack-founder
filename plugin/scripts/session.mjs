// Starts and stops what a product needs while you work on it (product/services.json).
// Usage (from the product repo, or with --dir <repo>):
//   node session.mjs status            what's listed, and what's running
//   node session.mjs up [id ...]        start the listed services (or just these), with what they depend on
//   node session.mjs down              stop everything of this product: its services, leftover dev processes, a build or
//                                      check still running; Docker and WSL too, unless something else still runs in Docker
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, openSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { freemem } from 'node:os';
import { join, resolve } from 'node:path';
import { busy, dbPort } from './ports.mjs';
import { fail, isWin, ok, parseArgs, platform, productDir, run } from './lib.mjs';

const args = parseArgs();
const [command, ...ids] = args._;
const dir = resolve(args.dir ?? '.');
const file = join(productDir(dir), 'services.json');
const listed = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')).services ?? [] : [];
const stateDir = join(dir, '.studio');
const pidFile = join(stateDir, 'pids.json');
const pids = existsSync(pidFile) ? JSON.parse(readFileSync(pidFile, 'utf8')) : {};
const savePids = () => { mkdirSync(stateDir, { recursive: true }); writeFileSync(pidFile, JSON.stringify(pids, null, 2)); };
// On macOS and Linux a build started by the chat leads no process group: its agents are found as its children.
function stopTree(pid) {
  if (isWin) { spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore' }); return; }
  const all = spawnSync('ps', ['-A', '-o', 'pid=,ppid='], { encoding: 'utf8' }).stdout.trim().split('\n').map((l) => l.trim().split(/\s+/).map(Number));
  const tree = [pid];
  for (let i = 0; i < tree.length; i++) for (const [p, parent] of all) if (parent === tree[i] && !tree.includes(p)) tree.push(p);
  for (const p of tree) try { process.kill(p); } catch { /* gone */ }
}
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Built-in services. Docker is implied by supabase and never listed on its own unless a product runs other containers.
const engineUp = () => ok('docker info --format "{{.ID}}"');
const builtins = {
  docker: {
    needs: [],
    running: engineUp,
    async start() {
      if (engineUp()) return;
      if (platform === 'mac' && ok('orb version')) run('orb', ['start']);
      else if (platform !== 'linux') run('docker', ['desktop', 'start', '--timeout', '180'], { allowFail: true });
      for (let i = 0; i < 90 && !engineUp(); i++) await sleep(2000);
      if (!engineUp()) throw new Error('Docker did not start within 3 minutes. Open Docker Desktop to see why.');
    },
    stop() {
      if (platform === 'mac' && ok('orb version')) run('orb', ['stop'], { allowFail: true });
      else if (platform !== 'linux') run('docker', ['desktop', 'stop', '--timeout', '120'], { allowFail: true, capture: true });
      if (isWin) run('wsl', ['--shutdown'], { allowFail: true });
    },
  },
  supabase: {
    needs: ['docker'],
    running: () => engineUp() && ok('pnpm exec supabase status', dir),
    async start() {
      const port = dbPort(dir);
      if (port && await busy(port)) throw new Error(`another product's database is open at the same address (${port}). Pause that product, or give this one its own address: node "${join(import.meta.dirname, 'catch-up.mjs')}" --dir "${dir}", then start it again.`);
      run('pnpm', ['exec', 'supabase', 'start'], { cwd: dir });
    },
    stop: () => engineUp() && run('pnpm', ['exec', 'supabase', 'stop'], { cwd: dir, allowFail: true }),
  },
};

// A listed service: a built-in ("use"), a background command ("run"), or explicit start/stop commands.
function service(s) {
  if (s.use) return { id: s.id, ...builtins[s.use], needs: [...(builtins[s.use]?.needs ?? []), ...(s.needs ?? [])] };
  if (s.run) {
    return {
      id: s.id, needs: s.needs ?? [],
      running: () => Boolean(pids[s.id]) && alive(pids[s.id]),
      start() {
        mkdirSync(stateDir, { recursive: true });
        const log = openSync(join(stateDir, `${s.id}.log`), 'a');
        const child = spawn(s.run, { cwd: dir, shell: true, detached: true, stdio: ['ignore', log, log], windowsHide: true });
        child.unref();
        pids[s.id] = child.pid;
        savePids();
      },
      stop() {
        const pid = pids[s.id];
        if (pid && alive(pid)) {
          if (isWin) spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore' });
          else try { process.kill(-pid); } catch { /* already gone */ }
        }
        delete pids[s.id];
        savePids();
      },
    };
  }
  return { id: s.id, needs: s.needs ?? [], running: () => (s.check ? ok(s.check, dir) : false), start: () => run(s.start, [], { cwd: dir }), stop: () => run(s.stop, [], { cwd: dir, allowFail: true }) };
}

const services = Object.fromEntries(listed.map((s) => [s.id, service(s)]));
for (const s of Object.values(services)) for (const n of s.needs) if (!services[n] && builtins[n]) services[n] = { id: n, ...builtins[n] };

// Dependency order: needs first.
function ordered(wanted) {
  const out = [];
  const visit = (id) => {
    if (out.includes(id)) return;
    if (!services[id]) throw new Error(`"${id}" isn't in product/services.json`);
    services[id].needs.forEach(visit);
    out.push(id);
  };
  wanted.forEach(visit);
  return out;
}

// Dev servers, test browsers and build watchers started from this folder that outlived their terminal.
function leftovers() {
  const names = /^(node|chrome|chromium|msedge|headless_shell|next-server|esbuild|turbo|vitest)(\.exe)?$/i;
  const protectedPids = new Set([process.pid, process.ppid]);
  let procs = [];
  if (isWin) {
    // In UTF-8: in the old Windows encoding a symbol in any program's command (→) broke the list, and pausing stopped half-way.
    const ps = run('powershell', ['-NoProfile', '-Command', '[Console]::OutputEncoding=New-Object Text.UTF8Encoding($false); Get-CimInstance Win32_Process | Select-Object ProcessId,Name,CommandLine | ConvertTo-Json -Compress'], { capture: true, allowFail: true }).out;
    procs = (ps ? [].concat(JSON.parse(ps)) : []).map((p) => ({ pid: p.ProcessId, name: p.Name, cmd: p.CommandLine ?? '' }));
  } else {
    procs = run('ps', ['-eo', 'pid=,comm=,args='], { capture: true, allowFail: true }).out.split('\n').map((l) => {
      const m = l.trim().match(/^(\d+)\s+(\S+)\s+(.*)$/);
      return m && { pid: Number(m[1]), name: m[2].split('/').pop(), cmd: m[3] };
    }).filter(Boolean);
  }
  // The folder itself, not one whose name starts the same (invoice and invoice-pro): what follows it is a slash, a quote
  // or the end, or a space when the path isn't in quotes.
  const at = dir.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const here = new RegExp(`"${at}(?=[\\\\/"]|$)|(?<!")${at}(?=[\\\\/"'\\s]|$)`);
  return procs.filter((p) => names.test(p.name) && here.test(p.cmd.toLowerCase()) && !protectedPids.has(p.pid) && !/claude/i.test(p.cmd));
}

/** Whether a process id still belongs to a build or verify runner (Windows reuses ids). */
function isRunner(pid) {
  const cmd = isWin
    ? run('powershell', ['-NoProfile', '-Command', `(Get-CimInstance Win32_Process -Filter "ProcessId=${pid}").CommandLine`], { capture: true, allowFail: true }).out
    : run('ps', ['-o', 'args=', '-p', String(pid)], { capture: true, allowFail: true }).out;
  return /build\.mjs|verify-run\.mjs/.test(cmd);
}

const gb = (b) => `${(b / 2 ** 30).toFixed(1)} GB`;

if (command === 'status') {
  if (!listed.length) console.log('This product lists no services, so nothing needs to run for it.');
  for (const id of Object.keys(services)) console.log(`${services[id].running() ? '●' : '○'} ${id}`);
  console.log(`Free memory: ${gb(freemem())}`);
} else if (command === 'up') {
  const order = ordered(ids.length ? ids : listed.map((s) => s.id));
  if (!order.length) console.log('Nothing to start: this product lists no services.');
  for (const id of order) {
    if (services[id].running()) { console.log(`● ${id} already running`); continue; }
    console.log(`-> starting ${id}`);
    try { await services[id].start(); } catch (e) { fail(`${id} didn't start: ${e.message}`); }
    console.log(`● ${id} running`);
  }
} else if (command === 'down') {
  const before = freemem();
  const order = ordered(Object.keys(services)).reverse();
  for (const id of order) {
    if (id === 'docker') continue; // last, after everything that runs inside it
    if (services[id].running()) { console.log(`-> stopping ${id}`); await services[id].stop(); }
  }
  // A build or check of this product still running: its runner left its process id. Stopped (with the agents it
  // started); it carries on from its own record at the next "carry on".
  const runnerFiles = [join(dir, '.artifacts', 'build', 'runner.pid'), ...(existsSync(join(dir, '.artifacts')) ? readdirSync(join(dir, '.artifacts')).map((d) => join(dir, '.artifacts', d, 'verify-run', 'runner.pid')) : [])].filter(existsSync);
  for (const f of runnerFiles) {
    const pid = Number(readFileSync(f, 'utf8'));
    if (!pid || !alive(pid) || !isRunner(pid)) continue;
    stopTree(pid);
    console.log(`-> stopped a ${/verify-run/.test(f) ? 'check' : 'build'} that was still running (it carries on from where it stopped when you resume)`);
  }
  const strays = leftovers();
  for (const p of strays) {
    if (isWin) spawnSync('taskkill', ['/PID', String(p.pid), '/T', '/F'], { stdio: 'ignore' });
    else try { process.kill(p.pid); } catch { /* gone */ }
  }
  if (strays.length) console.log(`-> stopped ${strays.length} leftover process(es): ${[...new Set(strays.map((p) => p.name))].join(', ')}`);
  // Docker and WSL stop only when nothing else runs in Docker: another product's database, or your own containers.
  if (builtins.docker.running()) {
    const others = run('docker', ['ps', '--format', '{{.Names}}'], { capture: true, allowFail: true }).out.split(/\r?\n/).filter(Boolean);
    if (others.length) console.log(`-> Docker keeps running: ${others.length} container(s) of other work still use it (${others.slice(0, 3).join(', ')})`);
    else { console.log('-> stopping Docker' + (isWin ? ' and WSL' : '')); builtins.docker.stop(); }
  }
  await sleep(3000);
  const freed = freemem() - before;
  console.log(`\nEverything for this product is stopped. Free memory: ${gb(freemem())}${freed > 2 ** 28 ? ` (${gb(freed)} released)` : ''}.`);
} else {
  fail('Usage: session.mjs status | up [id ...] | down   [--dir <product repo>]');
}
