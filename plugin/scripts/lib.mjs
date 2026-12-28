// Shared helpers for Full Stack Founder's scripts. Node 22+, no dependencies, Windows, macOS and Linux.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { isAbsolute, join, relative } from 'node:path';

export const platform = { win32: 'win', darwin: 'mac' }[process.platform] ?? 'linux';
export const isWin = platform === 'win';

// Small machine-level state (the workspace pointer, the doctor's cache) lives here, never in a repo.
// FOUNDER_STATE_DIR and FOUNDER_TRIAL_DIR let a test run as a brand-new computer without touching the real ones.
export const stateDir = process.env.FOUNDER_STATE_DIR || join(homedir(), '.claude', 'founder');
// Ideas checked before setup live here (Claude Code blocks writes inside ~/.claude); setup moves them into the workspace.
export const trialDir = process.env.FOUNDER_TRIAL_DIR || join(homedir(), 'founder-trial');
export function readState(file, fallback = {}) {
  try { return JSON.parse(readFileSync(join(stateDir, file), 'utf8')); } catch { return fallback; }
}
export function writeState(file, data) {
  mkdirSync(stateDir, { recursive: true });
  writeFileSync(join(stateDir, file), `${JSON.stringify(data, null, 2)}\n`);
}

// The workspace is the user's private repo (ideas, portfolio, settings). Found from STUDIO_DIR, then the pointer
// /founder:setup writes, then (Windows) the user environment, so it works without restarting terminals.
export function workspaceDir({ required = true } = {}) {
  const isolated = Boolean(process.env.FOUNDER_STATE_DIR);
  const candidates = [process.env.STUDIO_DIR, readState('state.json').workspace, isWin && !isolated ? readUserEnv('STUDIO_DIR') : ''];
  const dir = candidates.find((d) => d && existsSync(join(d, 'studio.config.json')));
  if (dir) return dir;
  if (required) fail('No workspace found. In Claude Code, say "set everything up" first.');
  return '';
}

// A product's knowledge folder: <repo>/product/, or <workspace>/products/<repo name>/product/ for products whose knowledge
// lives in the workspace (`knowledge: workspace`, chosen by /founder:adopt for public repos or repos you keep clean).
export function productDir(repoDir) {
  const inRepo = join(repoDir, 'product');
  if (existsSync(inRepo)) return inRepo;
  const ws = workspaceDir({ required: false });
  const alt = ws ? join(ws, 'products', repoDir.split(/[\\/]/).filter(Boolean).pop(), 'product') : '';
  return alt && existsSync(alt) ? alt : inRepo;
}

/** The product's services.json. Missing: {}. Broken: stops and says so, or every check in it would be off in silence. */
export function readServices(repoDir) {
  const file = join(productDir(repoDir), 'services.json');
  if (!existsSync(file)) return {};
  try { return JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, '')); } catch (e) { return fail(`The product's settings file can't be read (${file}): ${e.message}. Fix that line, then run this again. Nothing was checked.`); }
}

// Where an idea's notes (verdict, runs, brief) live, from its catalog metadata: <workspace>/ideas/<slug>/ until it
// becomes a product, then the product's knowledge folder (the same rule brief.mjs reads): in the workspace for
// `knowledge: workspace` or a folder-only product, else <products>/<name>/product/. Returns the folder, the git repo
// that holds it, the folder's path inside that repo, and the GitHub repo to link to (null when only on this computer).
export function notesFolder(ws, config, slug, body = '') {
  const m = (k) => body.match(new RegExp(`^${k}:\\s*(.+?)\\s*$`, 'm'))?.[1] ?? '';
  const idea = { folder: join(ws, 'ideas', slug), git: ws, rel: `ideas/${slug}`, link: config.studioRepo || null };
  const name = m('repo') ? m('repo').split('/').pop() : m('local');
  if (existsSync(idea.folder) || !name) return idea;
  const inWorkspace = m('knowledge') === 'workspace' || (!m('repo') && m('knowledge') !== 'repo');
  const found = inWorkspace
    ? { folder: join(ws, 'products', name, 'product'), git: ws, rel: `products/${name}/product`, link: config.studioRepo || null }
    : { folder: join(config.productsDir ?? '', name, 'product'), git: join(config.productsDir ?? '', name), rel: 'product', link: m('repo') || null };
  return existsSync(found.folder) ? found : idea;
}

// studio.config.json (shared) overlaid by studio.config.local.json (this machine's paths).
export function loadConfig(dir = workspaceDir({ required: false })) {
  if (!dir) return {};
  const read = (f) => (existsSync(join(dir, f)) ? JSON.parse(readFileSync(join(dir, f), 'utf8')) : {});
  return { ...read('studio.config.json'), ...read('studio.config.local.json') };
}

export function getPath(obj, key) {
  return key.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
}

// Runs a program. On Windows a shell is needed for .cmd shims (npx, pnpm), so arguments are quoted; elsewhere the
// arguments go straight to the program, so nothing is globbed or expanded. With no args, `cmd` is a shell command line.
const quote = (a) => (/^[\w@%+=:,./\\*-]+$/.test(a) ? a : `"${String(a).replace(/"/g, '\\"')}"`);
export function run(cmd, args = [], { cwd, capture = false, allowFail = false, input } = {}) {
  // An open stdin pipe makes some tools (pnpm) wait forever, so stdin is only a pipe when there's input to send.
  const stdio = [input === undefined ? 'inherit' : 'pipe', capture ? 'pipe' : 'inherit', capture ? 'pipe' : 'inherit'];
  const direct = !isWin && args.length > 0;
  const line = [cmd, ...args.map(quote)].join(' ');
  const r = direct
    ? spawnSync(cmd, args, { cwd, encoding: 'utf8', input, stdio })
    : spawnSync(line, { cwd, shell: true, encoding: 'utf8', input, stdio });
  if (r.status !== 0 && !allowFail) fail(`Failed (exit ${r.status}): ${line}${capture ? `\n${r.stderr}` : ''}`);
  return { code: r.status ?? 1, out: (r.stdout ?? '').trim(), err: (r.stderr ?? '').trim() };
}

// True when a shell command line exits 0. Output is swallowed.
export const ok = (line, cwd) => spawnSync(line, { cwd, shell: true, stdio: 'ignore' }).status === 0;

// Windows environment from the registry: about 30 ms, against about 250 ms for a PowerShell call.
const expand = (v) => v.replace(/%([^%]+)%/g, (m, k) => process.env[k] ?? m);
export function readRegEnv(name, scope = 'User') {
  const key = scope === 'User' ? 'HKCU\\Environment' : 'HKLM\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\Environment';
  const r = spawnSync('reg', ['query', key, '/v', name], { encoding: 'utf8' });
  const m = (r.stdout ?? '').match(new RegExp(`^\\s*${name}\\s+REG_\\w+\\s+(.*)$`, 'im'));
  return m ? expand(m[1].trim()) : '';
}
/** Windows: tools installed since this process's parent started (winget, mid-session) are found too. Added after the
 *  current PATH, so it never outranks what's already first (a test's stand-ins, or the founder's own choice). */
export function refreshPath() {
  if (isWin) process.env.Path = [process.env.Path, readRegEnv('Path', 'Machine'), readRegEnv('Path', 'User')].filter(Boolean).join(';');
}
export const readUserEnv = (name) => (isWin ? readRegEnv(name, 'User') : (process.env[name] ?? ''));

export function setUserEnv(name, value) {
  process.env[name] = value;
  if (!isWin) return `Add to your shell profile: export ${name}="${value}"`;
  run('powershell', ['-NoProfile', '-Command', `[Environment]::SetEnvironmentVariable('${name}','${value.replace(/'/g, "''")}','User')`]);
  return `${name}=${value}`;
}

export function addUserPath(dir) {
  if (!isWin) return `Add to your shell profile: export PATH="${dir}:$PATH"`;
  const current = spawnSync('reg', ['query', 'HKCU\\Environment', '/v', 'Path'], { encoding: 'utf8' }).stdout?.match(/Path\s+REG_\w+\s+(.*)$/im)?.[1]?.trim() ?? '';
  if (!expand(current).toLowerCase().split(';').includes(dir.toLowerCase())) setUserEnv('Path', current ? `${current};${dir}` : dir);
  return `${dir} is on your PATH`;
}

/** Starts the product with commands.dev from services.json unless it already answers at commands.url; stop() ends it
 *  and its children. Used by shots.mjs and app-check.mjs. */
export async function startApp(repoDir) {
  const commands = readServices(repoDir).commands ?? {};
  if (!commands.dev || !commands.url) throw new Error('services.json needs commands.dev and commands.url to start the app.');
  const up = () => fetch(commands.url).then(() => true, () => false);
  if (await up()) {
    const { anotherApp, notThisApp } = await import('./ports.mjs');
    const other = await anotherApp(commands.url, repoDir);
    if (other) { const why = notThisApp(commands.url, other); throw new Error(why[0].toUpperCase() + why.slice(1)); }
    return { url: commands.url, commands, started: false, stop() {} };
  }
  const { spawn } = await import('node:child_process');
  let app = spawn(commands.dev, { cwd: repoDir, shell: true, stdio: 'ignore', env: { ...process.env, NEXT_TELEMETRY_DISABLED: '1' }, detached: !isWin });
  const stop = () => {
    if (!app?.pid) return;
    if (isWin) spawnSync('taskkill', ['/PID', String(app.pid), '/T', '/F'], { stdio: 'ignore' });
    else try { process.kill(-app.pid); } catch {}
    app = null;
  };
  process.on('exit', stop);
  const until = Date.now() + 180_000;
  while (Date.now() < until && app?.exitCode === null) {
    await new Promise((r) => setTimeout(r, 1500));
    if (await up()) return { url: commands.url, commands, started: true, stop };
  }
  stop();
  throw new Error(`The app didn't answer at ${commands.url} within 3 minutes (${commands.dev}).`);
}

/** A spec's user story in a few plain words for the founder: its short title, or what "As a user, I want to …" wants. */
export function plainStory(line) {
  const s = line.replace(/\*\*|__|`/g, '').replace(/\s*\[[^\]]*\]\s*$/, '').trim();
  const title = s.replace(/\s*\bAs (?:an?|the) .+?, I want\b.*$/i, '').trim();
  if (title) return title.slice(0, 160);
  const want = s.match(/^As (?:an?|the) .+?, I want (?:to )?(.+?)(?:, so that\b.*)?\.?$/i)?.[1] ?? s;
  return `${want.charAt(0).toUpperCase()}${want.slice(1)}.`.slice(0, 160);
}
/** A command a product installs for itself (setup adds the Supabase CLI as a dev package, never system-wide): its own
 * copy in node_modules/.bin, quoted for a shell line, else the name (a system-wide install). */
export function productBin(dir, name) {
  const local = join(dir, 'node_modules', '.bin', process.platform === 'win32' ? `${name}.cmd` : name);
  return existsSync(local) ? `"${local}"` : name;
}
/** The browser script shots.mjs runs to fill the page's localStorage from sample data (key → value; strings stored as
 * they are, anything else as JSON). The data travels as base64, so the script has no double quotes: on Windows the
 * Playwright CLI goes through cmd.exe, whose quoting they break. */
export function fillScript(storage) {
  const b64 = Buffer.from(JSON.stringify(storage), 'utf8').toString('base64');
  return `() => { const d = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob('${b64}'), (c) => c.charCodeAt(0)))); localStorage.clear(); for (const k of Object.keys(d)) localStorage.setItem(k, typeof d[k] === 'string' ? d[k] : JSON.stringify(d[k])); }`;
}
// Plugins a product made with Full Stack Founder carries itself: declared in its own .claude/settings.json (committed),
// switched on only in that product, never installed for the whole computer. Claude Code keeps the downloaded files in
// its plugin folder, where skill.mjs finds them for the design agents.
export const PRODUCT_PLUGINS = [{ id: 'impeccable@impeccable', marketplace: 'pbakaus/impeccable' }];
export function hasProductPlugins(dir) {
  let s = {}; try { s = JSON.parse(readFileSync(join(dir, '.claude', 'settings.json'), 'utf8')); } catch { /* none yet */ }
  return PRODUCT_PLUGINS.every((p) => s.enabledPlugins?.[p.id] === true);
}
export function addProductPlugins(dir) {
  const claude = process.env.FOUNDER_CLAUDE || 'claude';
  for (const p of PRODUCT_PLUGINS) {
    for (const a of [['plugin', 'marketplace', 'add', p.marketplace, '--scope', 'project'], ['plugin', 'install', p.id, '--scope', 'project']]) {
      const r = run(claude, a, { cwd: dir, capture: true, allowFail: true });
      if (r.code !== 0) return { ok: false, why: `${claude} ${a.join(' ')}: ${(r.err || r.out).split(/\r?\n/).pop()}` };
    }
  }
  lintSkipsClaude(dir);
  return { ok: hasProductPlugins(dir) };
}
/** The product's lint (Biome) leaves Claude Code's own folder alone: Claude Code rewrites .claude/settings.json in its
 * own format whenever plugins change, so linting it fails `pnpm check` for nothing. */
export const CLAUDE_IGNORE = '!**/.claude';
/** Reports aren't code: a saved speed report made `pnpm check` fail after a full check (C14). */
export const AUDITS_IGNORE = '!**/audits';
export function lintSkipsClaude(dir) {
  const file = join(dir, 'biome.json');
  let b; try { b = JSON.parse(readFileSync(file, 'utf8')); } catch { return; }
  const includes = b.files?.includes ?? ['**'];
  if (includes.includes(CLAUDE_IGNORE)) return;
  b.files = { ...b.files, includes: [...includes, CLAUDE_IGNORE] };
  writeFileSync(file, `${JSON.stringify(b, null, 2)}\n`);
  run('pnpm', ['exec', 'biome', 'format', '--write', 'biome.json'], { cwd: dir, capture: true, allowFail: true }); // its own style
}
/** The newest version tag in `git ls-remote --tags --sort=-v:refname` output; a tag with no version number doesn't count. */
export const newestVersion = (out) => out.split('\n').map((l) => l.split('refs/tags/')[1]).find((t) => /\d+\.\d+/.test(t ?? '')) ?? null;

/** A name as a folder and GitHub name: "Émile's Café" is emile-s-cafe. Empty when it has no Latin letters or digits. */
const PLAIN = { ø: 'o', ß: 'ss', æ: 'ae', œ: 'oe', ł: 'l', đ: 'd', ð: 'd', þ: 'th', ı: 'i' }; // letters that don't come apart
export const kebab = (s) => s.toLowerCase().replace(/[øßæœłđðþı]/g, (c) => PLAIN[c]).normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export const step = (msg) => console.log(`\n-> ${msg}`);
export function fail(msg) {
  console.error(msg);
  process.exit(1);
}

// --flag value / --switch parsing.
export function parseArgs(argv = process.argv.slice(2)) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) out._.push(a);
    else if (argv[i + 1] && !argv[i + 1].startsWith('--')) out[a.slice(2)] = argv[++i];
    else out[a.slice(2)] = true;
  }
  return out;
}
/** A screenshot as a link the chat can show as it is: named by what it shows, relative to the product's folder. */
export function shotLink(name, file, cwd = process.cwd()) {
  const rel = relative(cwd, file); const to = rel.startsWith('..') || isAbsolute(rel) ? file : rel;
  return `[${name}](${to.replace(/\\/g, '/').replace(/ /g, '%20')})`;
}

/** The end of a command's output. When that cuts it, the first lines that name an error come before it: a build log
 * often says what failed at the top and ends with a long trace (F1: a reviewer saw the trace, not the error). */
export function tail(s, n = 25) {
  const all = String(s ?? '').trim().split(/\r?\n/);
  const cut = all.slice(0, -n);
  const named = cut.filter((l) => /\berror\b|\w+Error\b|\bfail(ed|ure)?\b|can't resolve|cannot find|not found|[✖×✗]/i.test(l) && !/\b0 (errors?|fail)/i.test(l)).slice(0, 5);
  return [...named, ...(named.length ? ['…'] : []), ...all.slice(-n)].join('\n');
}

/** A design's colour and size tokens: no secret, though the name says token. Only the template's file and ones named or
 *  kept as design; any other tokens.ts (an API's, billing's) still counts as risky. */
export const isDesignTokens = (f) => f === 'packages/shared/src/tokens.ts'
  || /(^|\/)(design|theme)[-_]?tokens\.(ts|js|css|json)$|(^|\/)(design|styles?|theme)\/(.+\/)?tokens\.(ts|js|css|json)$/i.test(f);

/** How the founder tries a finished build. A preview link is promised only when a host posted one on the pull request:
 * a product that isn't online yet has none (F1). `seen` is the pull request's checks and comments. */
export function tryItLine(pr, seen = '') {
  return pr && /https:\/\/[\w.-]+\.(vercel\.app|netlify\.app|pages\.dev|workers\.dev)\b/i.test(seen)
    ? `Try it before you say yes: open ${pr} and its preview link.`
    : 'Try it before you say yes: ask me to start it, and I\'ll open it for you.';
}

/** The programs in `ps -eo pid=,ucomm=,args=` (macOS and Linux). `comm` won't do: a Mac gives the full path, cut at 16
 *  characters, so node was never recognised and pausing left the app running. */
export const psList = (out) => out.split('\n').map((l) => l.trim().match(/^(\d+)\s+(\S+)\s+((\S+).*)$/)).filter(Boolean)
  .map(([, pid, name, cmd, program]) => ({ pid: Number(pid), name: name.includes('/') ? program.split('/').pop() : name, cmd }));
