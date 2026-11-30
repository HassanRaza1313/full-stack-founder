#!/usr/bin/env node
// Screenshots of a running app's pages at each size, saved to files in one call, so the design critic and QA look only
// at the few they need. Uses Playwright CLI (headless), with Microsoft Edge as the fallback browser.
//   node shots.mjs --url http://localhost:3000 --routes /,/plan [--sizes 1440x900,390x844] [--out .artifacts/<date>/shots]
//   node shots.mjs --serve .artifacts/design --routes /a.html,/b.html   (serves a folder of static previews itself; saves next to them)
//   node shots.mjs --start --routes /,/plan   (starts the product with commands.dev from services.json, waits for commands.url, stops it after)
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs, productDir } from './lib.mjs';

const args = parseArgs();
if (!args.url && !args.serve && !args.start) { console.error('Usage: shots.mjs --url <base url> | --serve <folder> | --start [--routes /,/plan] [--sizes 1440x900,390x844] [--out <folder>]'); process.exit(1); }
// --start: the product's own dev command, in the background, stopped (with its children) when this ends.
let app = null;
if (args.start) {
  const commands = (() => { try { return JSON.parse(readFileSync(join(productDir(process.cwd()), 'services.json'), 'utf8')).commands ?? {}; } catch { return {}; } })();
  if (!commands.dev || !commands.url) { console.error('services.json needs commands.dev and commands.url for --start.'); process.exit(1); }
  const already = await fetch(commands.url).then(() => true, () => false);
  if (!already) {
    app = spawn(commands.dev, { shell: true, stdio: 'ignore', env: { ...process.env, NEXT_TELEMETRY_DISABLED: '1' }, detached: process.platform !== 'win32' });
    const until = Date.now() + 180_000;
    let up = false;
    while (!up && Date.now() < until && app.exitCode === null) {
      await new Promise((r) => setTimeout(r, 1500));
      up = await fetch(commands.url).then(() => true, () => false);
    }
    if (!up) { stopApp(); console.error(`The app didn't answer at ${commands.url} within 3 minutes (${commands.dev}).`); process.exit(1); }
  }
  args.url = commands.url;
}
function stopApp() {
  if (!app?.pid) return;
  if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(app.pid), '/T', '/F'], { stdio: 'ignore' });
  else try { process.kill(-app.pid); } catch {}
  app = null;
}
process.on('exit', stopApp);
// --serve: a static server in a child process (this one blocks on each browser call), stopped at the end.
let server = null;
if (args.serve) {
  const root = resolve(String(args.serve));
  const code = "const h=require('http'),f=require('fs'),p=require('path');const r=process.argv[1];const t={'.html':'text/html','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'};" +
    "h.createServer((q,s)=>{const x=p.join(r,decodeURIComponent(q.url.split('?')[0]));if(!x.startsWith(r)||!f.existsSync(x)||f.statSync(x).isDirectory()){s.writeHead(404);return s.end();}s.writeHead(200,{'content-type':t[p.extname(x)]||'application/octet-stream'});f.createReadStream(x).pipe(s);}).listen(0,'127.0.0.1',function(){console.log(this.address().port);});";
  server = spawn(process.execPath, ['-e', code, root], { stdio: ['ignore', 'pipe', 'inherit'] });
  const port = await new Promise((ok, no) => { server.stdout.once('data', (d) => ok(String(d).trim())); server.once('exit', () => no(new Error('server stopped'))); });
  args.url = `http://127.0.0.1:${port}/`;
  args.out ??= root;
}
process.on('exit', () => server?.kill());
const routes = String(args.routes ?? '/').split(',').map((r) => r.trim()).filter(Boolean);
const sizes = String(args.sizes ?? '1440x900,390x844').split(',').map((s) => s.trim().split('x').map(Number));
const out = resolve(args.out ?? join('.artifacts', new Date().toLocaleDateString('en-CA'), 'shots'));
mkdirSync(out, { recursive: true });
// On Windows the CLI is a .cmd, so it runs through the shell, which splits unquoted paths at spaces ("Product Catalog").
const win = process.platform === 'win32';
const cli = (a) => spawnSync('playwright-cli', win ? a.map((x) => (/[\s&()]/.test(x) ? `"${x}"` : x)) : a, { encoding: 'utf8', shell: win, timeout: 90_000 });
if (cli(['--version']).status !== 0) { console.error('Playwright CLI isn\'t installed: say "set everything up" (build stage) to add it.'); process.exit(1); }

const session = `-s=founder-shots-${process.pid}`;
// Open on a blank page: a start URL that 404s (a folder of previews) would fail the open itself.
const tryOpen = (extra) => cli([session, 'open', 'about:blank', ...extra]).status === 0;
if (!tryOpen([]) && !tryOpen(['--browser', 'msedge'])) { console.error('No browser would start (Chrome or Edge).'); process.exit(1); }
const saved = []; const failed = [];
try {
  for (const [w, h] of sizes) {
    cli([session, 'resize', String(w), String(h)]);
    for (const r of routes) {
      const url = new URL(r, args.url).href;
      const name = `${(r.replace(/^\/|\/$/g, '') || 'home').replace(/[^a-z0-9]+/gi, '-')}-${w}x${h}.png`;
      const file = join(out, name);
      const ok = cli([session, 'goto', url]).status === 0 && cli([session, 'screenshot', '--filename', file]).status === 0 && existsSync(file);
      (ok ? saved : failed).push(ok ? file : `${r} at ${w}x${h} (is the app running at ${args.url}?)`);
    }
  }
} finally { cli([session, 'close']); }
console.log(JSON.stringify({ ok: failed.length === 0, folder: out, saved: saved.map((f) => f.slice(out.length + 1)), failed }, null, 1));
process.exit(failed.length ? 1 : 0);
