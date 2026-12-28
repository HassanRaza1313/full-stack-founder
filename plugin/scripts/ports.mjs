// The addresses a product uses on this computer, so two products can be open, built and checked at the same time.
// Each product has a number: 0 keeps the usual addresses (app 3000, database 54321), 1 uses 3001 and 54331, and so on.
// setup-product.mjs gives a new product a free number; catch-up.mjs moves an older one off a number another product has.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, realpathSync, writeFileSync } from 'node:fs';
import { createConnection } from 'node:net';
import { dirname, isAbsolute, join, resolve } from 'node:path';

const APP = 3000; const TESTS = 3100; const SLOTS = 90;
const DB = [54320, 54329]; const DB_API = 54321; const INSPECTOR = 8083;
const read = (f) => { try { return readFileSync(f, 'utf8'); } catch { return ''; } };
// Supabase's tool wrote config.toml, and since 2026 config.jsonc: a product has one or the other.
const DB_CONFIGS = ['config.jsonc', 'config.toml'];
const dbConfig = (dir) => DB_CONFIGS.map((f) => read(join(dir, 'supabase', f))).find(Boolean) ?? '';
const appPort = (dir) => { try { return Number(new URL(JSON.parse(read(join(dir, 'product', 'services.json')).replace(/^\uFEFF/, '')).commands.url).port) || 0; } catch { return 0; } };
/** The port of the product's local database, from its own config (0: it has none). */
export const dbPort = (dir) => Number(dbConfig(dir).match(/^\s*(?:\[api\]\s*$|"api"\s*:\s*\{)[\s\S]*?^\s*"?port"?\s*[=:]\s*(\d+)/m)?.[1] ?? 0);
/** The name its local database runs under ('': it has none). */
export const dbName = (dir) => dbConfig(dir).match(/^\s*"?project_id"?\s*[=:]\s*"([^"]+)"/m)?.[1] ?? '';
const slotIn = (n, base, step) => (n >= base && n < base + SLOTS * step && (n - base) % step === 0 ? (n - base) / step : null);
const slotsOf = (dir) => [slotIn(appPort(dir), APP, 1), slotIn(dbPort(dir), DB_API, 10)].filter((n) => n !== null);

/** The numbers the other products in these folders use. */
function taken(dir, folders) {
  const used = new Set(); const me = real(dir);
  for (const folder of new Set(folders.filter(Boolean).map((f) => resolve(f)))) {
    let names = []; try { names = readdirSync(folder, { withFileTypes: true }).filter((e) => e.isDirectory() && !e.name.startsWith('.')); } catch { /* no such folder */ }
    for (const e of names) { const other = join(folder, e.name); if (real(other) !== me) for (const n of slotsOf(other)) used.add(n); }
  }
  return used;
}

/** Moves the product to a number no other product in these folders has: every file that names its addresses changes
 *  together. Nothing moves when its own is free already, or when the app's start command isn't one we know how to move.
 *  Returns the files it changed. */
export function ownAddresses(dir, folders = []) {
  const now = slotIn(appPort(dir), APP, 1);
  const web = join(dir, 'apps', 'web', 'package.json');
  const DEV = /("dev":\s*"next dev(?:\s+--(?:turbopack|turbo|webpack))?)(?:\s+-p\s+\d+)?"/;
  if (now === null || !DEV.test(read(web))) return [];
  const used = taken(dir, [dirname(resolve(dir)), ...folders]);
  if (!slotsOf(dir).some((n) => used.has(n))) return [];
  let to = 0; while (used.has(to)) to += 1;
  if (to >= SLOTS) return [];
  const dbNow = slotIn(dbPort(dir), DB_API, 10) ?? 0;
  const changed = [];
  const edit = (rel, change) => {
    const f = join(dir, rel); const before = read(f); const after = before && change(before);
    if (after && after !== before) { writeFileSync(f, after, 'utf8'); changed.push(rel); }
  };
  const app = (s) => s.replace(new RegExp(`\\b(localhost|127\\.0\\.0\\.1):${APP + now}\\b`, 'g'), `$1:${APP + to}`);
  const moved = (p) => (Number(p) >= DB[0] + 10 * dbNow && Number(p) <= DB[1] + 10 * dbNow ? Number(p) + 10 * (to - dbNow) : Number(p) === INSPECTOR + dbNow ? INSPECTOR + to : p);
  const db = (s) => s.replace(/\b(localhost|127\.0\.0\.1):(\d+)\b/g, (m, host, p) => `${host}:${moved(p)}`);
  edit('product/services.json', app);
  edit('apps/web/package.json', (s) => s.replace(DEV, to ? `$1 -p ${APP + to}"` : '$1"'));
  edit('apps/web/playwright.config.ts', (s) => s.replace(`?? "${TESTS + now}"`, `?? "${TESTS + to}"`));
  for (const f of ['.env.example', '.env.local', 'apps/web/.env.local']) edit(f, (s) => db(app(s)));
  for (const f of ['packages/shared/src/env.ts', 'packages/shared/src/env.test.ts', 'README.md']) edit(f, app);
  for (const f of DB_CONFIGS) edit(`supabase/${f}`, (s) => app(s).replace(/^(\s*(?:#|\/\/)?\s*"?(?:\w+_)?port"?\s*[=:]\s*)(\d+)/gm, (m, k, p) => `${k}${moved(p)}`));
  return changed;
}

/** Whether something answers at a port on this computer. */
export const busy = (port) => new Promise((done) => {
  const c = createConnection({ port, host: '127.0.0.1' });
  const end = (v) => { c.destroy(); done(v); };
  c.setTimeout(2000, () => end(false)).on('connect', () => end(true)).on('error', () => end(false));
});

/** Where this folder's browser tests start their own copy of the app: the same place every time, and another folder's
 *  elsewhere, so a build never tests what another build is showing. Tickets built at once take the ones after it. */
export function testPort(dir) {
  let h = 2166136261;
  for (const ch of real(dir)) h = Math.imul(h ^ ch.codePointAt(0), 16777619) >>> 0;
  return 20000 + (h % 600) * 20;
}

// --- Whose app is that? ----------------------------------------------------------------------------------------------
const plain = (p) => { const s = p.replace(/\\/g, '/').replace(/\/+$/, ''); return process.platform === 'linux' ? s : s.toLowerCase(); };
function real(p) { try { return plain(realpathSync.native(p)); } catch { return plain(resolve(p)); } }
const within = (p, folder) => p === folder || p.startsWith(`${folder}/`);
/** The project a path belongs to: the nearest folder with a .git. '' when there's none. */
function projectOf(path) {
  for (let d = resolve(path); ; d = dirname(d)) { if (existsSync(join(d, '.git'))) return d; if (dirname(d) === d) return ''; }
}
const paths = (cmd) => [...cmd.matchAll(/"([^"]+)"|(\S+)/g)].map((m) => m[1] ?? m[2]).filter((t) => isAbsolute(t));

/** The program answering at a port: the full paths in its command, and its working folder where the system tells. */
function listener(port) {
  const out = (cmd, a) => spawnSync(cmd, a, { encoding: 'utf8', timeout: 20_000, windowsHide: true }).stdout ?? '';
  if (process.platform === 'win32') {
    return paths(out('powershell', ['-NoProfile', '-Command', `[Console]::OutputEncoding=New-Object Text.UTF8Encoding($false); Get-NetTCPConnection -State Listen -LocalPort ${port} -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess -Unique | ForEach-Object { (Get-CimInstance Win32_Process -Filter "ProcessId=$_").CommandLine }`]));
  }
  const pid = out('lsof', ['-nP', `-iTCP:${port}`, '-sTCP:LISTEN', '-t']).trim().split('\n')[0] || out('ss', ['-ltnpH', `sport = :${port}`]).match(/pid=(\d+)/)?.[1];
  if (!pid) return [];
  let cwd = ''; try { cwd = realpathSync(`/proc/${pid}/cwd`); } catch { cwd = out('lsof', ['-a', '-p', pid, '-d', 'cwd', '-Fn']).match(/^n(.+)$/m)?.[1] ?? ''; }
  return [cwd, ...paths(out('ps', ['-o', 'args=', '-p', pid]))].filter(Boolean);
}

/** The folder of another project whose app answers at this address, or '' (nothing there, this product's own app, or no
 *  way to tell). Without this, a check of one product could pass or fail on another one's app. */
export async function anotherApp(url, dir) {
  let u; try { u = new URL(url); } catch { return ''; }
  if (!/^(localhost|127\.0\.0\.1|\[::1\])$/.test(u.hostname)) return '';
  const found = listener(Number(u.port) || (u.protocol === 'https:' ? 443 : 80));
  const mine = real(dir);
  if (found.some((p) => within(real(p), mine))) return '';
  const myProject = real(projectOf(dir) || dir);
  return found.map((p) => (existsSync(p) ? projectOf(p) : '')).find((p) => p && real(p) !== myProject) ?? '';
}
export const notThisApp = (url, other) => `another project's app is open at ${url} (${other}), so this product's own app wasn't checked. Stop that one, or give this product its own address: node "${join(import.meta.dirname, 'catch-up.mjs')}" --dir <this product>, then run this again`;
