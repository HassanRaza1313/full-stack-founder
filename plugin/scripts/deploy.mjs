#!/usr/bin/env node
// The mechanics of a product's first deploy, so the chat only guides and asks: which host and parts it needs, which
// tools are signed in, which settings are still missing in production (names only: values never pass through here),
// and, once it's live, whether the production address answers and sends the security headers.
//   node deploy.mjs check [--dir .] [--host vercel|cloudflare]
//   node deploy.mjs smoke --url https://<production address>
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { fail, parseArgs, productBin, productDir } from './lib.mjs';

const args = parseArgs();
const [cmd] = args._;
const dir = resolve(args.dir ?? '.');
const read = (p) => { try { return readFileSync(p, 'utf8'); } catch { return ''; } };
const sh = (line, cwd = dir) => { const r = spawnSync(line, { cwd, shell: true, encoding: 'utf8', timeout: 60_000 }); return { ok: r.status === 0, out: `${r.stdout ?? ''}${r.stderr ?? ''}` }; };

/** How to call Vercel's tool here. In the Claude desktop app on Windows it can't save in its usual folder ("EXDEV", live
 *  test 2026-12-22), so a sign-in made from the chat keeps its settings in ~/.vercel-cli. A sign-in made before is used. */
export function vercelTool(ok = (line) => sh(line).ok) {
  return ok('vercel whoami') ? 'vercel' : `vercel --global-config "${join(homedir(), '.vercel-cli').replace(/\\/g, '/')}"`;
}

/** Setting names the product needs in production: .env.example's names, without the local-only ones. */
export function neededNames(envExample) {
  const local = new Set(['APP_URL']);
  return [...envExample.matchAll(/^([A-Z][A-Z0-9_]+)=/gm)].map((m) => m[1]).filter((n) => !local.has(n));
}
/** Which of the names appear in a host's listing (any format: a table or JSON), so no values are ever read. */
export const presentIn = (listing, names) => names.filter((n) => new RegExp(`\\b${n}\\b`).test(listing));

/** Public settings (NEXT_PUBLIC_…) are written into the app when it's built, so on Cloudflare they're read from a file at
 *  build time, not from the host. Which ones that file has for real: not empty, not this computer, not a test key. Names only. */
export function buildValues(envFile, names) {
  const pub = names.filter((n) => n.startsWith('NEXT_PUBLIC_'));
  const real = (n) => {
    const v = (envFile.match(new RegExp(`^${n}=(.*)$`, 'm'))?.[1] ?? '').trim().replace(/^["']|["']$/g, '');
    return Boolean(v) && !/127\.0\.0\.1|localhost/.test(v) && !/^[123]x0{10}/.test(v) && !/^pk_test_/.test(v);
  };
  return { set: pub.filter(real), missing: pub.filter((n) => !real(n)) };
}

/** Whether a Node.js version meets a package's engines range (">=22.19.0", "^20.19.0 || >=22.12.0"); no range: yes. */
export function meetsNode(range, version) {
  const v = String(version).replace(/^v/, '').split('.').map(Number);
  const ge = (w) => { for (let i = 0; i < 3; i++) { if ((v[i] ?? 0) !== (w[i] ?? 0)) return (v[i] ?? 0) > (w[i] ?? 0); } return true; };
  const alts = String(range ?? '').split('||').map((a) => a.trim()).filter(Boolean);
  if (!alts.length) return true;
  return alts.some((alt) => alt.split(/\s+/).every((part) => {
    const m = part.match(/^(>=|\^|~)?v?(\d+)(?:\.(\d+))?(?:\.(\d+))?/);
    if (!m) return true;
    const w = [m[2], m[3], m[4]].map((n) => Number(n ?? 0));
    if (m[1] === '^' || m[1] === '~') return v[0] === w[0] && (m[1] === '^' || v[1] === w[1]) && ge(w);
    return ge(w);
  }));
}

const isMain = process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop());
if (!isMain) {
  // Imported for its helpers (tests): run nothing.
} else if (cmd === 'check') {
  const knowledge = productDir(dir);
  const adr = read(join(dir, 'docs', 'adr', '0008-deployment-target.md'));
  const arch = read(join(knowledge, 'discovery', '04-product', 'architecture.md')) || read(join(dir, 'docs', 'adr', '0001-architecture.md'));
  const parts = arch.match(/^parts:\s*([a-z, ]+)$/im)?.[1].split(',').map((s) => s.trim()).filter(Boolean) ?? null;
  const custom = /^stack:\s*custom\b/m.test(arch);
  const pkg = read(join(dir, 'package.json')) + read(join(dir, 'apps', 'web', 'package.json'));
  // The host: asked for, else what the code is set up for, else the hosting record's first hosting row, else
  // Cloudflare (the studio default for demos and production; Vercel only when a product outgrows Workers).
  const recorded = adr.match(/^\|[^|\n]*hosting[^|\n]*\|([^|\n]+)/im)?.[1] ?? '';
  const host = args.host ?? (/@opennextjs\/cloudflare|wrangler/.test(pkg) ? 'cloudflare'
    : existsSync(join(dir, 'vercel.json')) || /^\s*vercel/i.test(recorded) ? 'vercel' : 'cloudflare');
  // The host's tool may need a newer Node.js than this computer has (C15): say so before any sign-in, so the founder
  // updates it with their own installer (it may ask for an administrator) instead of a sign-in that can't work.
  const toolPkg = [join(dir, 'node_modules', 'wrangler', 'package.json'), join(dir, 'apps', 'web', 'node_modules', 'wrangler', 'package.json')].map(read).find(Boolean);
  const needs = host === 'cloudflare' && toolPkg ? (JSON.parse(toolPkg).engines?.node ?? '') : '';
  const node = { version: process.version, needs: needs || 'any', ok: meetsNode(needs, process.version) };
  const vercel = host === 'vercel' ? vercelTool() : '';
  const tools = {
    vercel: host === 'vercel' ? (vercel === 'vercel' || sh(`${vercel} whoami`).ok ? 'signed in' : sh('vercel --version').ok ? `not signed in: \`${vercel} login\`` : 'not installed: `npm i -g vercel`') : 'not needed',
    wrangler: host === 'cloudflare' ? (!node.ok ? `Node.js ${process.version} is too old for Cloudflare's tool (needs ${needs}): the founder updates Node.js first, with its installer from nodejs.org` : sh('npx --yes wrangler whoami').out.match(/associated with the email|You are logged in/i) ? 'signed in' : 'not signed in: the founder runs `npx wrangler login`') : 'not needed',
    supabase: existsSync(join(dir, 'supabase')) ? (sh(`${productBin(dir, 'supabase')} projects list`).ok ? 'signed in' : 'not signed in: the founder runs `pnpm exec supabase login`') : 'not needed',
  };
  // Settings the hosting record rules out (no error service) aren't asked for.
  const noErrors = /^\|\s*Errors?\s*\|\s*None\b/im.test(adr);
  const all = neededNames(read(join(dir, '.env.example'))).filter((n) => !(noErrors && /SENTRY/.test(n)));
  const web = existsSync(join(dir, 'apps', 'web', 'package.json')) ? 'apps/web/' : '';
  const buildFile = `${web}.env.production.local`;
  // Vercel builds on its own computers with its own settings; for Cloudflare this computer builds. APP_VERSION comes with each deploy.
  const names = host === 'cloudflare' ? all.filter((n) => !n.startsWith('NEXT_PUBLIC_') && n !== 'APP_VERSION') : all.filter((n) => n !== 'APP_VERSION');
  const buildSettings = host === 'cloudflare' ? { file: buildFile, ...buildValues(read(join(dir, buildFile)), all) } : undefined;
  let listing = '';
  if (host === 'vercel' && tools.vercel === 'signed in') listing = sh(`${vercel} env ls production`).out;
  if (host === 'cloudflare' && tools.wrangler === 'signed in') {
    // From the app's folder: wrangler reads the app's name in its wrangler.jsonc there. Before the first deploy it has no app to list.
    const at = ['wrangler.jsonc', 'wrangler.json', 'wrangler.toml'].some((f) => existsSync(join(dir, web, f))) ? join(dir, web) : dir;
    const r = sh('npx --yes wrangler secret list', at);
    if (r.ok) listing = r.out;
  }
  const set = listing ? presentIn(listing, names) : [];
  const linked = existsSync(join(dir, 'supabase', '.temp', 'project-ref'));
  const verifyDir = [join(knowledge, 'audits'), join(dir, 'audits')].find((d) => existsSync(d));
  const lastVerify = verifyDir ? spawnSync('git', ['log', '-1', '--format=%cs', '--', verifyDir], { cwd: dir, encoding: 'utf8' }).stdout.trim() : '';
  console.log(JSON.stringify({
    ok: true, host, custom, parts, decided: /^Status:\s*accepted/m.test(adr),
    node, tools, ...(vercel ? { vercelCommand: vercel } : {}), database: existsSync(join(dir, 'supabase')) ? (linked ? 'linked to a project' : 'not linked: `pnpm exec supabase link --project-ref <ref>`') : 'none',
    settings: { needed: names.length, set: listing ? set.length : 'unknown until signed in and, on Cloudflare, deployed once', missing: listing ? names.filter((n) => !set.includes(n)) : names },
    ...(buildSettings ? { buildSettings } : {}),
    lastVerify: lastVerify || 'never',
  }, null, 1));
} else if (cmd === 'smoke') {
  if (!args.url) fail('Usage: deploy.mjs smoke --url https://<production address>');
  const base = String(args.url).replace(/\/$/, '');
  const get = async (p) => { const t = Date.now(); try { const r = await fetch(base + p, { redirect: 'manual' }); return { path: p, status: r.status, ms: Date.now() - t, headers: r.headers, body: await r.text() }; } catch (e) { return { path: p, status: 0, error: e.message }; } };
  const home = await get('/'); const health = await get('/api/health');
  const h = home.headers ?? new Headers();
  const headers = { hsts: Boolean(h.get('strict-transport-security')), csp: Boolean(h.get('content-security-policy')), nosniff: h.get('x-content-type-options') === 'nosniff', https: base.startsWith('https://') };
  // Built with this computer's settings, the app answers but its sign-in and data call the founder's own computer.
  const scripts = [...new Set([...(home.body ?? '').matchAll(/<script[^>]+src="([^"]+)"/g)].map((m) => new URL(m[1].replace(/&amp;/g, '&'), `${base}/`)).filter((u) => u.origin === new URL(base).origin).map((u) => u.pathname + u.search))].slice(0, 40);
  const code = [home.body ?? '', ...(await Promise.all(scripts.map(get))).map((r) => r.body ?? '')].join('\n');
  const problems = [
    ...(/http:\/\/127\.0\.0\.1:\d+|http:\/\/localhost:54321/.test(code) ? ["the live app uses this computer's own address: it was built without its production settings (buildSettings in `deploy.mjs check`). Fill them in, build and deploy again"] : []),
    ...(home.status === 0 || home.status >= 400 ? [`home answered ${home.status || home.error}`] : []),
    ...(health.status >= 500 || health.status === 0 ? [`health answered ${health.status || health.error}`] : []),
    ...Object.entries(headers).filter(([, v]) => !v).map(([k]) => `missing ${k}`),
  ];
  console.log(JSON.stringify({ ok: problems.length === 0, url: base, home: { status: home.status, ms: home.ms }, health: health.status === 404 ? 'none' : health.status, headers, problems }, null, 1));
  process.exit(problems.length ? 1 : 0);
} else {
  fail('Usage: deploy.mjs check [--dir .] [--host vercel|cloudflare] | smoke --url <production address>');
}
