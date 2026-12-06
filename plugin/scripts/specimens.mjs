#!/usr/bin/env node
// Eight style families, written by us (nothing copied from anyone's site), rendered as one-screen pages with the
// product's own name, so a founder with no references still has something real to react to.
//   node specimens.mjs --name "Rota Meals" [--line "<one line on what it does>"] [--out .artifacts/design/specimens]
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from './lib.mjs';

// d: display font, t: text font, bg/ink/soft/acc/acc2: colours, r: corner radius (px), pad: density (px), hero: layout,
// card: how panels are set apart.
export const FAMILIES = {
  'calm-professional': { label: 'Calm and professional', d: 'Inter Tight', t: 'Inter', bg: '#ffffff', ink: '#111827', soft: '#6b7280', acc: '#2453d6', acc2: '#e8eefc', r: 8, pad: 24, hero: 'left', card: 'border' },
  'bold-colourful': { label: 'Bold and colourful', d: 'Archivo Black', t: 'Archivo', bg: '#fff4d6', ink: '#14110f', soft: '#4a4038', acc: '#ff4d2e', acc2: '#3a5bff', r: 18, pad: 26, hero: 'stacked', card: 'tint' },
  editorial: { label: 'Editorial', d: 'Fraunces', t: 'Source Serif 4', bg: '#fbfaf7', ink: '#1b1b1b', soft: '#5f5a52', acc: '#b3261e', acc2: '#efe9df', r: 0, pad: 28, hero: 'centered', card: 'rule' },
  playful: { label: 'Playful', d: 'Baloo 2', t: 'Nunito', bg: '#f3f0ff', ink: '#2a1e5c', soft: '#6a5fa0', acc: '#7a4dff', acc2: '#ffd84d', r: 24, pad: 24, hero: 'split', card: 'shadow' },
  'dense-technical': { label: 'Dense and technical', d: 'IBM Plex Sans', t: 'IBM Plex Sans', bg: '#f6f7f9', ink: '#0f172a', soft: '#475569', acc: '#0e7490', acc2: '#e2e8f0', r: 4, pad: 14, hero: 'left', card: 'border' },
  'quiet-luxury': { label: 'Quiet luxury', d: 'Cormorant Garamond', t: 'Jost', bg: '#f4f1ec', ink: '#1f1d1a', soft: '#7a736a', acc: '#1f1d1a', acc2: '#e7e1d8', r: 2, pad: 34, hero: 'centered', card: 'flat' },
  'warm-friendly': { label: 'Warm and friendly', d: 'DM Serif Display', t: 'DM Sans', bg: '#fff8f1', ink: '#2b1d14', soft: '#7b6152', acc: '#d9622b', acc2: '#ffe7d3', r: 14, pad: 24, hero: 'split', card: 'tint' },
  'dark-product': { label: 'Dark product', d: 'Space Grotesk', t: 'Inter', bg: '#0b0d12', ink: '#e7e9ee', soft: '#9aa1ad', acc: '#7c9cff', acc2: '#171b24', r: 12, pad: 22, hero: 'stacked', card: 'border' },
};

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function render(key, name, line = 'Does the one job your customers hire it for, simply.') {
  const f = FAMILIES[key];
  const fonts = [...new Set([f.d, f.t])].map((x) => `family=${x.replace(/ /g, '+')}:wght@400;600;700`).join('&');
  const panel = { border: `border:1px solid color-mix(in srgb,${f.ink} 14%,transparent)`, shadow: 'box-shadow:0 10px 30px rgba(0,0,0,.10)', tint: `background:${f.acc2}`, flat: `background:color-mix(in srgb,${f.ink} 4%,${f.bg})`, rule: `border-top:2px solid ${f.ink};border-radius:0` }[f.card];
  const hero = { left: 'grid-template-columns:1.2fr 1fr;text-align:left', split: 'grid-template-columns:1fr 1fr;text-align:left', centered: 'grid-template-columns:1fr;text-align:center;justify-items:center', stacked: 'grid-template-columns:1fr;text-align:left' }[f.hero];
  const n = esc(name);
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${n} · ${f.label}</title>
<link href="https://fonts.googleapis.com/css2?${fonts}&display=swap" rel="stylesheet">
<style>*{box-sizing:border-box}body{margin:0;background:${f.bg};color:${f.ink};font:16px/1.55 '${f.t}',system-ui,sans-serif}
h1,h2,.logo{font-family:'${f.d}',Georgia,serif;letter-spacing:-.01em;margin:0}
nav{display:flex;justify-content:space-between;align-items:center;padding:${f.pad}px 6vw}.logo{font-size:22px}nav a{color:${f.soft};margin-left:22px;text-decoration:none}
.hero{display:grid;gap:40px;align-items:center;padding:${f.pad * 2}px 6vw;${hero}}h1{font-size:${f.hero === 'stacked' ? 64 : 54}px;line-height:1.04;max-width:14ch}
p.lede{color:${f.soft};font-size:19px;max-width:46ch}.btns{display:flex;gap:12px;margin-top:22px;flex-wrap:wrap}
.b{padding:13px 22px;border-radius:${f.r}px;font-weight:600;text-decoration:none}.b1{background:${f.acc};color:${f.bg}}.b2{border:1.5px solid ${f.ink};color:${f.ink}}
.shot{min-height:240px;border-radius:${f.r}px;${panel};padding:${f.pad}px;display:grid;gap:10px;align-content:start;width:100%}
.row{height:12px;border-radius:6px;background:color-mix(in srgb,${f.ink} 10%,transparent)}.row.a{background:${f.acc};width:40%}
.cards{display:grid;grid-template-columns:repeat(3,1fr);gap:${f.pad}px;padding:0 6vw ${f.pad * 2}px}.card{border-radius:${f.r}px;padding:${f.pad}px;${panel}}
.card h2{font-size:21px;margin-bottom:6px}.card p{margin:0;color:${f.soft}}.k{color:${f.acc};font-weight:700}</style></head>
<body><nav><span class="logo">${n}</span><span><a href="#">How it works</a><a href="#">Pricing</a><a href="#">Sign in</a></span></nav>
<section class="hero"><div><h1>${n}</h1><p class="lede">${esc(line)}</p><div class="btns"><a class="b b1" href="#">Start free</a><a class="b b2" href="#">See how it works</a></div></div>
<div class="shot"><div class="row a"></div><div class="row"></div><div class="row" style="width:80%"></div><div class="row" style="width:65%"></div></div></section>
<section class="cards"><div class="card"><span class="k">01</span><h2>Set it up once</h2><p>A short sentence about the first step.</p></div><div class="card"><span class="k">02</span><h2>Let it run</h2><p>A short sentence about what happens next.</p></div><div class="card"><span class="k">03</span><h2>See the result</h2><p>A short sentence about the outcome.</p></div></section>
</body></html>`;
}

const isMain = process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop());
if (isMain) {
  const args = parseArgs();
  if (!args.name) { console.error('Usage: specimens.mjs --name "<Product name>" [--line "<what it does>"] [--out <folder>]'); process.exit(1); }
  const out = resolve(args.out ?? join('.artifacts', 'design', 'specimens'));
  mkdirSync(out, { recursive: true });
  for (const k of Object.keys(FAMILIES)) writeFileSync(join(out, `${k}.html`), render(k, args.name, args.line), 'utf8');
  console.log(JSON.stringify({ ok: true, folder: out, files: Object.keys(FAMILIES).map((k) => `${k}.html`) }, null, 1));
}
