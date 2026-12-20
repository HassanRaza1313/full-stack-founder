// Flow tests, quick cases Q3 and Q4 (flow-tests/cases.md): pausing one product stops everything of that product (its
// services, a build or check still running) and nothing of another; Docker and WSL stop only when nothing else needs
// them. Real processes, a stand-in Docker (records its calls; `docker ps` answers from a list).
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { script } from './helpers.mjs';

const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
function machine(running) {
  const root = mkdtempSync(join(tmpdir(), 'pause-'));
  const bin = join(root, 'bin'); mkdirSync(bin);
  const log = join(root, 'docker.log'); const ps = join(root, 'ps.txt');
  writeFileSync(ps, running.join('\n'));
  writeFileSync(join(bin, 'docker.mjs'), `import { appendFileSync, readFileSync } from 'node:fs';
const a = process.argv.slice(2); appendFileSync(${JSON.stringify(log)}, a.join(' ') + '\\n');
if (a[0] === 'ps') { console.log(readFileSync(${JSON.stringify(ps)}, 'utf8')); process.exit(0); }
process.exit(0);\n`);
  writeFileSync(join(bin, 'docker.cmd'), `@node "${join(bin, 'docker.mjs')}" %*\r\n`);
  writeFileSync(join(bin, 'docker'), `#!/bin/sh\nexec node "${join(bin, 'docker.mjs')}" "$@"\n`, { mode: 0o755 });
  writeFileSync(join(bin, 'wsl.cmd'), '@exit /b 0\r\n');
  const env = { ...process.env, PATH: `${bin}${process.platform === 'win32' ? ';' : ':'}${process.env.PATH}` };
  const product = (name) => {
    const dir = join(root, name); mkdirSync(join(dir, 'product'), { recursive: true });
    writeFileSync(join(dir, 'product', 'services.json'), JSON.stringify({ services: [{ id: 'worker', run: 'node -e "setInterval(() => {}, 1000)"' }] }));
    return dir;
  };
  const session = (dir, cmd) => spawnSync('node', [script('session.mjs'), cmd, '--dir', dir], { env, encoding: 'utf8', timeout: 120_000 });
  const pidOf = (dir) => JSON.parse(readFileSync(join(dir, '.studio', 'pids.json'), 'utf8')).worker;
  return { root, env, log, product, session, pidOf, calls: () => { try { return readFileSync(log, 'utf8'); } catch { return ''; } } };
}

test('Q3: pausing one product stops its services and its running build, and leaves another product running', async () => {
  const m = machine(['supabase_db_party-planner']);
  const a = m.product('shift-meals'); const b = m.product('party-planner');
  m.session(a, 'up'); m.session(b, 'up');
  // A build of A still running, as the build runner leaves its own process id.
  const runner = join(m.root, 'stand-in', 'build.mjs'); mkdirSync(join(m.root, 'stand-in')); writeFileSync(runner, 'setInterval(() => {}, 1000);\n');
  const build = spawn(process.execPath, [runner, 'run', '--dir', '.'], { cwd: a, detached: true, stdio: 'ignore' }); build.unref();
  mkdirSync(join(a, '.artifacts', 'build'), { recursive: true }); writeFileSync(join(a, '.artifacts', 'build', 'runner.pid'), String(build.pid));
  await wait(500);
  const pa = m.pidOf(a); const pb = m.pidOf(b);
  assert.ok(alive(pa) && alive(pb) && alive(build.pid));
  const r = m.session(a, 'down');
  // Under a busy machine (the whole suite at once) a stopped process can take a moment to go.
  for (let i = 0; i < 50 && (alive(pa) || alive(build.pid)); i++) await wait(100);
  assert.equal(alive(pa), false, "A's service stopped");
  assert.equal(alive(build.pid), false, "A's running build stopped (it carries on later from its record)");
  assert.equal(alive(pb), true, "B's service still running");
  assert.match(r.stdout, /build/i, 'it says the build was stopped');
  m.session(b, 'down');
});

test('Q4: Docker and WSL stop only when nothing else is running in Docker', async () => {
  const busy = machine(['supabase_db_party-planner']);
  const a = busy.product('shift-meals');
  const r1 = busy.session(a, 'down');
  assert.doesNotMatch(busy.calls(), /desktop stop/, 'another product still uses Docker: it stays');
  assert.match(r1.stdout, /Docker (keeps|stays) running/i);
  const idle = machine([]);
  const a2 = idle.product('shift-meals');
  idle.session(a2, 'down');
  // On Linux Docker is a system service, not an app: pause leaves it alone.
  if (process.platform === 'linux') assert.doesNotMatch(idle.calls(), /desktop stop/);
  else assert.match(idle.calls(), /desktop stop/, 'nothing else in Docker: it stops');
});
