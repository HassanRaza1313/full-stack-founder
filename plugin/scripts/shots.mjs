#!/usr/bin/env node
// Screenshots of a running app's pages at each size, saved to files in one call, so the design critic and QA look only
// at the few they need. Uses Playwright CLI (headless), with Microsoft Edge as the fallback browser.
//   node shots.mjs --url http://localhost:3000 --routes /,/plan [--sizes 1440x900,390x844] [--out .artifacts/<date>/shots]
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from './lib.mjs';

const args = parseArgs();
if (!args.url) { console.error('Usage: shots.mjs --url <base url> [--routes /,/plan] [--sizes 1440x900,390x844] [--out <folder>]'); process.exit(1); }
const routes = String(args.routes ?? '/').split(',').map((r) => r.trim()).filter(Boolean);
const sizes = String(args.sizes ?? '1440x900,390x844').split(',').map((s) => s.trim().split('x').map(Number));
const out = resolve(args.out ?? join('.artifacts', new Date().toLocaleDateString('en-CA'), 'shots'));
mkdirSync(out, { recursive: true });
// On Windows the CLI is a .cmd, so it runs through the shell, which splits unquoted paths at spaces ("Product Catalog").
const win = process.platform === 'win32';
const cli = (a) => spawnSync('playwright-cli', win ? a.map((x) => (/[\s&()]/.test(x) ? `"${x}"` : x)) : a, { encoding: 'utf8', shell: win, timeout: 90_000 });
if (cli(['--version']).status !== 0) { console.error('Playwright CLI isn\'t installed: say "set everything up" (build stage) to add it.'); process.exit(1); }

const session = `-s=founder-shots-${process.pid}`;
const tryOpen = (extra) => cli([session, 'open', args.url, ...extra]).status === 0;
if (!tryOpen([]) && !tryOpen(['--browser', 'msedge'])) { console.error(`Couldn't open a browser at ${args.url}. Is the app running?`); process.exit(1); }
const saved = []; const failed = [];
try {
  for (const [w, h] of sizes) {
    cli([session, 'resize', String(w), String(h)]);
    for (const r of routes) {
      const url = new URL(r, args.url).href;
      const name = `${(r.replace(/^\/|\/$/g, '') || 'home').replace(/[^a-z0-9]+/gi, '-')}-${w}x${h}.png`;
      const file = join(out, name);
      const ok = cli([session, 'goto', url]).status === 0 && cli([session, 'screenshot', '--filename', file]).status === 0 && existsSync(file);
      (ok ? saved : failed).push(ok ? file : `${r} at ${w}x${h}`);
    }
  }
} finally { cli([session, 'close']); }
console.log(JSON.stringify({ ok: failed.length === 0, folder: out, saved: saved.map((f) => f.slice(out.length + 1)), failed }, null, 1));
process.exit(failed.length ? 1 : 0);
