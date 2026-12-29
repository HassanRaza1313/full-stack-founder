#!/usr/bin/env node
// The mechanical half of a product's verification skill: start the app (or use the running one), check it answers,
// load each key route, screenshot it at each size, stop it. One call, one verdict: PASS, ISSUES or BLOCKED, with the
// evidence saved to files. The other half (signing in, clicking through a flow) is the product's own
// .claude/skills/verify-app/SKILL.md, done with Playwright CLI.
//   node app-check.mjs [--dir .] [--routes /,/plan] [--sizes 1440x900,390x844] [--label <ticket or step>] [--out <folder>]
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs, readServices, startApp } from './lib.mjs';

const args = parseArgs();
const dir = resolve(args.dir ?? '.');
const here = dirname(fileURLToPath(import.meta.url));
const services = readServices(dir);
const routes = String(args.routes ?? (services.paths?.routes ?? ['/']).join(',')).split(',').map((r) => r.trim()).filter(Boolean);
const date = new Date().toLocaleDateString('en-CA');
const out = resolve(args.out ?? join(dir, '.artifacts', date, 'evidence', String(args.label ?? 'app')));
mkdirSync(out, { recursive: true });
const finish = (status, extra) => {
  const result = { status, folder: out.slice(dir.length + 1), ...extra };
  writeFileSync(join(out, 'check.json'), JSON.stringify(result, null, 2));
  console.log(JSON.stringify(result, null, 1));
  process.exit(status === 'PASS' ? 0 : 1);
};

let app;
try { app = await startApp(dir); } catch (e) { finish('BLOCKED', { why: e.message }); }
// One dropped request is tried again: a connection the app had just closed made a working page read as broken.
const timed = async (url, again = true) => { const t = Date.now(); try { const r = await fetch(url, { redirect: 'manual' }); return { status: r.status, ms: Date.now() - t }; } catch (e) { if (again) return timed(url, false); return { status: 0, ms: Date.now() - t, error: e.message }; } };
const pages = [];
for (const r of routes) pages.push({ route: r, ...(await timed(new URL(r, app.url).href)) });
// Health: the product's own route when it has one; a 404 means it has none, which isn't a failure.
const health = await timed(new URL(services.commands?.health ?? '/api/health', app.url).href);
const shots = spawnSync(process.execPath, [join(here, 'shots.mjs'), '--url', app.url, '--routes', routes.join(','), '--sizes', String(args.sizes ?? '1440x900,390x844'), '--out', join(out, 'shots')], { cwd: dir, encoding: 'utf8' });
app.stop();
const shotResult = (() => { try { return JSON.parse(shots.stdout.slice(shots.stdout.indexOf('{'))); } catch { return { ok: false, failed: [shots.stderr.trim().split('\n').pop()] }; } })();
const broken = pages.filter((p) => !p.status || p.status >= 400);
const problems = [...broken.map((p) => `${p.route} answered ${p.status || p.error}`), ...(health.status >= 500 || health.status === 0 ? [`health check answered ${health.status || health.error}`] : []), ...(shotResult.failed ?? [])];
finish(problems.length ? 'ISSUES' : 'PASS', { url: app.url, pages, health: health.status === 404 ? 'none' : health.status, screenshots: (shotResult.saved ?? []).map((f) => `shots/${f}`), problems });
