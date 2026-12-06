#!/usr/bin/env node
// The look-and-feel board, in one call: screenshots of the live sites the founder named or the researcher found, the
// founder's own screenshots, and our eight style specimens with the product's name, numbered on one page, plus a single
// image of that page to show in the chat. Screenshots stay in .artifacts/ (never committed, never shipped).
//   node moodboard.mjs --name "<Product>" [--line "<what it does>"] [--refs .artifacts/design/references.json] [--no-specimens] [--out .artifacts/design]
// references.json: [{ "url": "https://…", "title": "…", "why": "what's worth taking" } | { "file": "<a screenshot>", "title": "…", "why": "…" }]
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from './lib.mjs';
import { FAMILIES, render } from './specimens.mjs';

const args = parseArgs();
if (!args.name) { console.error('Usage: moodboard.mjs --name "<Product>" [--line "<what it does>"] [--refs <references.json>] [--no-specimens] [--out .artifacts/design]'); process.exit(1); }
const here = dirname(fileURLToPath(import.meta.url));
const out = resolve(args.out ?? join('.artifacts', 'design'));
const refsFile = resolve(args.refs ?? join(out, 'references.json'));
const refs = existsSync(refsFile) ? JSON.parse(readFileSync(refsFile, 'utf8')) : [];
const shots = (a) => { const r = spawnSync(process.execPath, [join(here, 'shots.mjs'), ...a], { encoding: 'utf8', timeout: 240_000 }); try { return JSON.parse(r.stdout.slice(r.stdout.indexOf('{'))); } catch { return { ok: false, saved: [], failed: [r.stderr.trim().split('\n').pop()] }; } };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const tiles = []; const failed = [];

refs.forEach((ref, i) => {
  const folder = join(out, 'refs', String(i + 1));
  mkdirSync(folder, { recursive: true });
  if (ref.file) {
    if (!existsSync(ref.file)) { failed.push(`${ref.title ?? ref.file}: file not found`); return; }
    const dest = join(folder, basename(ref.file)); copyFileSync(ref.file, dest);
    tiles.push({ kind: 'yours', title: ref.title ?? 'Your screenshot', why: ref.why, img: dest });
    return;
  }
  const r = shots(['--url', ref.url, '--routes', '/', '--sizes', '1440x900', '--out', folder]);
  if (r.saved?.length) tiles.push({ kind: 'site', title: ref.title ?? new URL(ref.url).hostname, why: ref.why, url: ref.url, img: join(folder, r.saved[0]) });
  else failed.push(`${ref.url}: ${r.failed?.[0] ?? 'no screenshot'}`);
});

if (!args['no-specimens']) {
  const folder = join(out, 'specimens');
  mkdirSync(folder, { recursive: true });
  const keys = Object.keys(FAMILIES);
  for (const k of keys) writeFileSync(join(folder, `${k}.html`), render(k, args.name, args.line), 'utf8');
  const r = shots(['--serve', folder, '--routes', keys.map((k) => `/${k}.html`).join(','), '--sizes', '1440x900']);
  for (const k of keys) {
    const img = join(folder, `${k}-html-1440x900.png`);
    if (existsSync(img)) tiles.push({ kind: 'specimen', title: FAMILIES[k].label, why: 'One of our style families, with your name in it.', img, family: k });
    else failed.push(`specimen ${k}: ${r.failed?.[0] ?? 'no screenshot'}`);
  }
}

tiles.forEach((t, i) => { t.n = i + 1; });
const rel = (p) => p.slice(out.length + 1).replace(/\\/g, '/');
const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(args.name)} · look and feel</title>
<style>body{margin:0;padding:32px;background:#f4f4f2;color:#16161a;font:15px/1.45 system-ui,sans-serif}h1{margin:0 0 4px;font-size:30px}p.s{margin:0 0 24px;color:#5b5b63}
.g{display:grid;grid-template-columns:repeat(3,1fr);gap:22px}.t{background:#fff;border-radius:10px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,.08)}
.t img{display:block;width:100%;aspect-ratio:16/10;object-fit:cover;object-position:top;border-bottom:1px solid #eee}.c{padding:12px 14px}
.n{display:inline-block;min-width:30px;padding:3px 9px;border-radius:14px;background:#16161a;color:#fff;font-weight:700;margin-right:8px;text-align:center}
.k{font-size:12px;color:#7a7a82;margin-left:6px}.w{margin:6px 0 0;color:#3d3d45}</style></head><body>
<h1>${esc(args.name)}: which of these feels right?</h1><p class="s">Say the numbers you like and what you like about them, the ones you don't, or "you pick".</p>
<div class="g">${tiles.map((t) => `<div class="t"><img src="${rel(t.img)}" alt=""><div class="c"><span class="n">${t.n}</span><b>${esc(t.title)}</b><span class="k">${{ site: 'live site', yours: 'yours', specimen: 'our specimen' }[t.kind]}</span><p class="w">${esc(t.why)}</p></div></div>`).join('')}</div></body></html>`;
writeFileSync(join(out, 'moodboard.html'), html, 'utf8');
const height = 160 + Math.ceil(tiles.length / 3) * 400;
const board = shots(['--serve', out, '--routes', '/moodboard.html', '--sizes', `1440x${height}`]);
console.log(JSON.stringify({ ok: tiles.length > 0, board: join(out, 'moodboard.html'), image: board.saved?.[0] ? join(out, board.saved[0]) : null, tiles: tiles.map((t) => ({ n: t.n, title: t.title, kind: t.kind, ...(t.url && { url: t.url }), ...(t.family && { family: t.family }) })), failed }, null, 1));
