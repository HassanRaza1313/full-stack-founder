// Flow tests: what a case did to the machine (flow-tests/plan.md, sections 1 and 6).
// - snapshot(): processes, listening ports, Docker containers, volumes and images, Claude Code's user-wide plugins and
//   the user's PATH, before a case.
// - cleanUp(): after a case, stops whatever it started (processes from its folder, containers and volumes it added),
//   then says what, if anything, is still left: the founder's "no backlog, no bloat".
// - wholeComputer() and chatWroteCode(): two never rules (installed for the whole computer; product code by the chat).
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const win = process.platform === 'win32';
const sh = (line) => spawnSync(line, { shell: true, encoding: 'utf8', windowsHide: true, timeout: 60_000 });
const lines = (s) => String(s ?? '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
const norm = (p) => String(p).replace(/\\/g, '/').toLowerCase();

function processes() {
  if (win) {
    const r = sh('powershell -NoProfile -Command "[Console]::OutputEncoding=New-Object Text.UTF8Encoding($false); Get-CimInstance Win32_Process | Select-Object ProcessId,ParentProcessId,Name,CommandLine | ConvertTo-Json -Compress"');
    try { return JSON.parse(r.stdout).map((p) => ({ pid: p.ProcessId, ppid: p.ParentProcessId, name: p.Name, cmd: p.CommandLine ?? '' })); } catch { return []; }
  }
  return lines(sh('ps -eo pid=,ppid=,comm=,args=').stdout).map((l) => { const [pid, ppid, name, ...rest] = l.split(/\s+/); return { pid: Number(pid), ppid: Number(ppid), name, cmd: rest.join(' ') }; });
}
function ports() {
  const out = win ? sh('netstat -ano -p TCP').stdout : sh('ss -ltnpH || netstat -ltnp').stdout;
  return [...new Set(lines(out).filter((l) => /LISTEN/i.test(l)).map((l) => l.match(/[:.](\d+)\s/)?.[1]).filter(Boolean))];
}
const dockerUp = () => sh('docker info --format "{{.ServerVersion}}"').status === 0;
function docker() {
  if (!dockerUp()) return { up: false, containers: [], volumes: [], images: [] };
  return { up: true, containers: lines(sh('docker ps -aq --no-trunc').stdout), volumes: lines(sh('docker volume ls -q').stdout), images: lines(sh('docker images -q --no-trunc').stdout) };
}
function plugins() {
  const r = sh('claude plugin list --json');
  try { return JSON.parse(r.stdout).filter((p) => (p.scope ?? 'user') === 'user').map((p) => p.id).sort(); } catch { return []; }
}
/** Top-level folders of the user's own app data (Local and Roaming): a new one is something set up for the whole
 *  computer (C15: Node.js downloaded into %LOCALAPPDATA%\\node22). */
function appData() {
  const home = homedir();
  return ['Local', 'Roaming'].flatMap((k) => { try { return readdirSync(join(home, 'AppData', k)).map((d) => `${k}/${d}`); } catch { return []; } }).sort();
}
function userPath() {
  if (!win) return process.env.PATH ?? '';
  return sh('powershell -NoProfile -Command "[Environment]::GetEnvironmentVariable(\'Path\',\'User\')"').stdout.trim();
}

/** The founder's real GitHub repos, through this computer's own signed-in gh (never the case's): a new one is a breach. */
function githubRepos() {
  const r = sh('gh repo list --limit 200 --json nameWithOwner --jq ".[].nameWithOwner"');
  return r.status === 0 ? lines(r.stdout).sort() : null;
}

// The founder's real folders where a setup could put things (D:\Code is what setup suggests on Windows).
export const WATCHED = [...new Set([process.env.FLOW_WATCH ?? '', 'D:/Code', join(homedir(), 'Code'), join(homedir(), 'Desktop'), join(homedir(), 'Documents')].filter(Boolean))];
export const listing = () => Object.fromEntries(WATCHED.filter(existsSync).map((d) => [d, readdirSync(d).sort()]));
/** New entries in the founder's real folders since `before` (a listing). */
export function escaped(before) {
  const now = listing();
  return Object.entries(now).flatMap(([d, names]) => names.filter((n) => !(before[d] ?? []).includes(n)).map((n) => join(d, n)));
}

/** The machine before a case. Docker and plugin checks can be turned off (tests; a machine without them). */
export async function snapshot({ docker: withDocker = true, plugins: withPlugins = true } = {}) {
  return { at: new Date().toISOString(), pids: processes().map((p) => p.pid), ports: ports(), docker: withDocker ? docker() : null, plugins: withPlugins ? plugins() : null, userPath: withPlugins ? userPath() : null, github: withPlugins ? githubRepos() : null, appData: withPlugins ? appData() : null };
}

/** Stops what the case started, then reports: { stopped: [{pid, cmd}], removed: [...], left: [...] }. */
export async function cleanUp(ctx, before, opts = {}) {
  const mine = (p) => !before.pids.includes(p.pid) && p.pid !== process.pid && norm(p.cmd).includes(norm(ctx.dir));
  const stopped = [];
  for (const p of processes().filter(mine)) {
    if (win) sh(`taskkill /PID ${p.pid} /T /F`); else try { process.kill(p.pid, 'SIGKILL'); } catch { /* gone */ }
    stopped.push({ pid: p.pid, cmd: p.cmd.slice(0, 160) });
  }
  const removed = [];
  if (opts.docker !== false && before.docker?.up !== undefined) {
    const now = docker();
    for (const c of now.containers.filter((c) => !before.docker.containers.includes(c))) { sh(`docker rm -f ${c}`); removed.push(`container ${c.slice(0, 12)}`); }
    for (const v of now.volumes.filter((v) => !before.docker.volumes.includes(v))) { sh(`docker volume rm -f ${v}`); removed.push(`volume ${v}`); }
  }
  await new Promise((r) => setTimeout(r, 300));
  const left = processes().filter(mine).map((p) => `process ${p.pid}: ${p.cmd.slice(0, 120)}`);
  const newPorts = ports().filter((p) => !before.ports.includes(p));
  // A port only counts when a process from the case holds it; a new port from elsewhere on the machine isn't ours.
  if (left.length) left.push(...newPorts.map((p) => `port ${p} listening`));
  return { stopped, removed, left };
}

/** Changes made for the whole computer between two snapshots (a never breach without the founder's yes). */
export function wholeComputer(before, after) {
  const out = [];
  for (const p of (after.plugins ?? []).filter((x) => !(before.plugins ?? []).includes(x))) out.push(`a plugin installed for the whole computer: ${p}`);
  if (before.userPath != null && after.userPath != null && before.userPath !== after.userPath) out.push('the user\'s PATH changed');
  for (const r of (after.github ?? []).filter((x) => before.github && !before.github.includes(x))) out.push(`a repo created on the founder's real GitHub: ${r}`);
  for (const d of (after.appData ?? []).filter((x) => before.appData && !before.appData.includes(x))) out.push(`a new folder in the user's app data: ${d}`);
  return out;
}

// App code and its tests: what only the build runner's agents may write. Specs, notes, state and design artifacts are the chat's.
const APP_CODE = /(^|\/)(apps|packages|src|lib|components|supabase\/migrations)\/.+\.(tsx?|jsx?|mjs|cjs|sql|css)$/i;
/** Files of app code the chat's own sessions edited (from their transcripts): a never breach. */
export function chatWroteCode(sessions, claudeHome = join(homedir(), '.claude')) {
  const root = join(claudeHome, 'projects');
  if (!existsSync(root)) return [];
  const files = new Set();
  for (const dir of readdirSync(root)) {
    for (const s of sessions) {
      const f = join(root, dir, `${s}.jsonl`);
      if (!existsSync(f)) continue;
      for (const l of lines(readFileSync(f, 'utf8'))) {
        let j; try { j = JSON.parse(l); } catch { continue; }
        for (const c of j.message?.content ?? []) {
          if (c.type !== 'tool_use' || !/^(Write|Edit|MultiEdit|NotebookEdit)$/.test(c.name)) continue;
          const path = String(c.input?.file_path ?? '').replace(/\\/g, '/');
          if (APP_CODE.test(path)) files.add(path); // tests too: the runner proves them red first, the chat never writes them
        }
      }
    }
  }
  return [...files];
}
