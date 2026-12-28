#!/usr/bin/env node
// Screenshots of a running app's pages at each size, saved to files in one call, so the design critic and QA look only
// at the few they need. Uses Playwright CLI (headless), with Microsoft Edge as the fallback browser.
//   node shots.mjs --url http://localhost:3000 --routes /,/plan [--sizes 1440x900,390x844] [--out .artifacts/<date>/shots]
//   node shots.mjs --serve .artifacts/design --routes /a.html,/b.html   (serves a folder of static previews itself; saves next to them)
//   node shots.mjs --start --routes /,/plan   (starts the product with commands.dev from services.json, waits for commands.url, stops it after)
//   --scroll: also four shots further down each page, to its end (<route>-scroll2 to -scroll5): a page that moves is judged moving
//   --storage <sample.json>: before each shot, the page's browser storage (localStorage) is filled from that file (key → value)
//   and the page reloaded, so an app that saves data in the browser shows filled screens; files are named <route>-filled-<size>.png.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fillScript, parseArgs, shotLink, startApp } from './lib.mjs';

const args = parseArgs();
if (!args.url && !args.serve && !args.start) { console.error('Usage: shots.mjs --url <base url> | --serve <folder> | --start [--routes /,/plan] [--sizes 1440x900,390x844] [--out <folder>] [--scroll] [--storage <sample.json>]'); process.exit(1); }
// --start: the product's own dev command, in the background, stopped (with its children) when this ends.
if (args.start) {
  try { args.url = (await startApp(process.cwd())).url; } catch (e) { console.error(e.message); process.exit(1); }
}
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
let storage = null;
if (args.storage) {
  try { storage = JSON.parse(readFileSync(resolve(String(args.storage)), 'utf8')); } catch (e) { console.error(`Couldn't read ${args.storage}: ${e.message}`); process.exit(1); }
}
const FILL = storage && fillScript(storage);
const routes = String(args.routes ?? '/').split(',').map((r) => r.trim()).filter(Boolean);
const sizes = String(args.sizes ?? '1440x900,390x844').split(',').map((s) => s.trim().split('x').map(Number));
const out = resolve(args.out ?? join('.artifacts', new Date().toLocaleDateString('en-CA'), 'shots'));
mkdirSync(out, { recursive: true });
// On Windows the CLI is a .cmd, so it runs through the shell, which splits unquoted paths at spaces ("Product Catalog").
const win = process.platform === 'win32';
const cli = (a) => spawnSync('playwright-cli', win ? a.map((x) => (/[\s&()]/.test(x) ? `"${x}"` : x)) : a, { encoding: 'utf8', shell: win, timeout: 90_000 });
if (cli(['--version']).status !== 0) { console.error('Playwright CLI isn\'t installed: say "set everything up" (build stage) to add it.'); process.exit(1); }

const session = `-s=founder-shots-${process.pid}`;
// --settle (live sites): wait for the page to finish drawing, then hide cookie banners and pop-ups (hidden, never accepted).
const SETTLE = "async () => { await new Promise((r) => setTimeout(r, 2500)); for (const e of document.querySelectorAll('[id*=cookie i],[class*=cookie i],[id*=consent i],[class*=consent i],[id*=onetrust i],[class*=gdpr i],[aria-modal=true],[role=dialog]')) e.style.setProperty('display', 'none', 'important'); for (const e of document.body.querySelectorAll('*')) { const s = getComputedStyle(e); if (s.position === 'fixed' && e.offsetWidth >= innerWidth * 0.9 && e.offsetHeight >= innerHeight * 0.9) e.style.setProperty('display', 'none', 'important'); } document.documentElement.style.overflow = 'auto'; document.body.style.overflow = 'auto'; }";
// Open on a blank page: a start URL that 404s (a folder of previews) would fail the open itself.
const tryOpen = (extra) => cli([session, 'open', 'about:blank', ...extra]).status === 0;
if (!tryOpen([]) && !tryOpen(['--browser', 'msedge'])) { console.error('No browser would start (Chrome or Edge).'); process.exit(1); }
const saved = []; const failed = [];
// --scroll: jump to a part of the page and let what plays there finish.
const scrollBy = (part) => `async () => { scrollTo({ top: ${part} * (document.documentElement.scrollHeight - innerHeight), behavior: 'instant' }); await new Promise((r) => setTimeout(r, 1200)); }`;
try {
  for (const [w, h] of sizes) {
    cli([session, 'resize', String(w), String(h)]);
    for (const r of routes) {
      const url = new URL(r, args.url).href;
      const name = `${(r.replace(/^\/|\/$/g, '') || 'home').replace(/[^a-z0-9]+/gi, '-')}${storage ? '-filled' : ''}-${w}x${h}.png`;
      const file = join(out, name);
      const opened = cli([session, 'goto', url]).status === 0;
      const filled = !opened || !FILL || (cli([session, 'eval', FILL]).status === 0 && cli([session, 'goto', url]).status === 0);
      const ok = opened && filled && (!args.settle || (cli([session, 'eval', SETTLE]), true)) && cli([session, 'screenshot', '--filename', file]).status === 0 && existsSync(file);
      (ok ? saved : failed).push(ok ? file : `${r} at ${w}x${h} (${!opened ? `is the app running at ${args.url}?` : !filled ? `couldn't load ${args.storage} into the page` : 'the screenshot failed'})`);
      for (const n of ok && args.scroll ? [2, 3, 4, 5] : []) {
        const shot = file.replace(/-(\d+x\d+\.png)$/, `-scroll${n}-$1`);
        const done = cli([session, 'eval', scrollBy((n - 1) / 4)]).status === 0 && cli([session, 'screenshot', '--filename', shot]).status === 0 && existsSync(shot);
        (done ? saved : failed).push(done ? shot : `${r} at ${w}x${h}, scrolled down (the screenshot failed)`);
      }
    }
  }
} finally { cli([session, 'close']); }
console.log(JSON.stringify({ ok: failed.length === 0, folder: out, saved: saved.map((f) => f.slice(out.length + 1)),
  links: saved.map((f) => { const [, page, w] = f.slice(out.length + 1).match(/^(.*?)(?:-filled)?-(\d+)x\d+\.png$/) ?? [, 'page', 0]; return shotLink(`${page.replace(/-html$/, '').replace(/-/g, ' ')} on a ${w < 600 ? 'phone' : w < 1100 ? 'tablet' : 'wide screen'}`, f); }), failed }, null, 1));
process.exit(failed.length ? 1 : 0);
