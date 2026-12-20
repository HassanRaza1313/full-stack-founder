#!/usr/bin/env node
// The look in two picks. First a style family from the sheet the plugin ships (a picture, no browser), then one of three
// live sites in that family: the founder's own links or screenshots first, then our list (references/looks.json), all
// shot in one browser. Screenshots stay in .artifacts/ (never committed, never shipped).
//   node moodboard.mjs families                     → the sheet of the eight families, to show in the chat
//   node moodboard.mjs refs --family <key> [--refs .artifacts/design/references.json] [--out .artifacts/design]
//   node moodboard.mjs check-sites                  → (maintainers, monthly CI) shoots every site in looks.json; lists the broken
//   node moodboard.mjs make-sheet                   → (maintainers) redraws assets/families.png from specimens.mjs
// Shots of live sites are kept on this computer for 30 days (<founder state>/looks), so a repeat pick needs no browser;
// --fresh shoots again.
// references.json (the founder's or the researcher's, optional): [{ "url", "title", "why" } | { "file": "<a screenshot>", "title", "why" }]
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs, shotLink, stateDir } from './lib.mjs';
import { FAMILIES, render } from './specimens.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const sheet = join(root, 'assets', 'families.png');
// One line each on how the family feels, for the sheet and the chat.
export const FEELS = {
  'calm-professional': 'Clear and trustworthy; stays out of the way',
  'bold-colourful': 'Loud colour and big type; hard to forget',
  editorial: 'Reads like a good magazine; words first',
  playful: 'Rounded, bright and fun to use',
  'dense-technical': 'Lots on screen, precise, made for experts',
  'quiet-luxury': 'Space, restraint, fine type',
  'warm-friendly': 'Soft colours and photos; feels human',
  'dark-product': 'Dark, sharp and modern; built for focus',
};
const parse = (r) => { try { return JSON.parse(r.stdout.slice(r.stdout.indexOf('{'))); } catch { return { ok: false, saved: [], failed: [String(r.stderr ?? '').trim().split('\n').pop() || 'no screenshot'] }; } };
const shots = (a) => parse(spawnSync(process.execPath, [join(here, 'shots.mjs'), ...a], { encoding: 'utf8', timeout: 300_000 }));
const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };
// shots.mjs names a file after its route: "https://linear.app" → "https-linear-app-1440x900.png".
const shotName = (url) => `${url.replace(/^\/|\/$/g, '').replace(/[^a-z0-9]+/gi, '-')}-1440x900.png`;
// A page that drew nothing (a bot check, a blocked script) saves as a near-empty image: smaller than this, it doesn't count.
export const BLANK = 20_000;
const usable = (f) => existsSync(f) && statSync(f).size >= BLANK;
const cacheDir = join(stateDir, 'looks');
const MONTH = 30 * 24 * 3600 * 1000;
/** A kept shot of this site, if it's under 30 days old and not blank. */
export const cached = (url, dir = cacheDir, now = Date.now()) => {
  const f = join(dir, shotName(url));
  return usable(f) && now - statSync(f).mtimeMs < MONTH ? f : null;
};
/** Shoots the sites into a folder; returns the usable files by URL and the failures. */
function shoot(urls, folder) {
  const res = shots(['--url', urls[0], '--routes', urls.join(','), '--sizes', '1440x900', '--settle', '--out', folder]);
  const ok = {}; const failed = [];
  for (const u of urls) {
    const f = join(folder, shotName(u));
    if (!res.saved?.includes(shotName(u))) failed.push(`${u}: no screenshot`);
    else if (!usable(f)) failed.push(`${u}: blank page (a bot check or a pop-up)`);
    else ok[u] = f;
  }
  return { ok, failed };
}

/** The three to show: the founder's own first, then the family's list, one per site, in order; the rest are spares. */
export function pick(own, list, n = 3) {
  const seen = new Set(); const all = [];
  for (const r of [...own, ...list]) {
    const key = r.file ?? host(r.url);
    if (!seen.has(key)) { seen.add(key); all.push(r); }
  }
  return { show: all.slice(0, n), spare: all.slice(n) };
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
const args = parseArgs();
const cmd = isMain ? args._[0] : null;
if (!isMain) { /* imported for pick() */ } else if (cmd === 'families') {
  console.log(JSON.stringify({ ok: existsSync(sheet), image: sheet, families: Object.keys(FAMILIES).map((k, i) => ({ n: i + 1, key: k, label: FAMILIES[k].label, feel: FEELS[k] })) }, null, 1));
} else if (cmd === 'refs') {
  const looks = JSON.parse(readFileSync(join(root, 'references', 'looks.json'), 'utf8'));
  const family = String(args.family ?? '');
  if (!looks[family]) { console.error(`Usage: moodboard.mjs refs --family <${Object.keys(looks).filter((k) => k[0] !== '$').join('|')}>`); process.exit(1); }
  const out = resolve(args.out ?? join('.artifacts', 'design'));
  const refsFile = resolve(args.refs ?? join(out, 'references.json'));
  // A references.json this script wrote earlier holds our own picks: only the founder's or the researcher's count here.
  const own = existsSync(refsFile) ? JSON.parse(readFileSync(refsFile, 'utf8')).filter((r) => !r.ours) : [];
  // Sites already kept come first, so a repeat pick shows the same ones and opens no browser.
  const list = looks[family].map((r) => ({ ...r, ours: true }));
  if (!args.fresh) list.sort((a, b) => Number(Boolean(cached(b.url))) - Number(Boolean(cached(a.url))));
  const { show, spare } = pick(own, list);
  const folder = join(out, 'refs'); mkdirSync(folder, { recursive: true });
  const shown = []; const failed = [];
  let batch = show;
  // Up to three rounds: a site that won't load is swapped for the next one on the list.
  for (let round = 0; round < 3 && batch.length; round++) {
    for (const r of batch.filter((x) => x.file)) {
      if (existsSync(r.file)) { const dest = join(folder, basename(r.file)); copyFileSync(r.file, dest); shown.push({ ...r, img: dest }); } else failed.push(`${r.file}: file not found`);
    }
    const sites = batch.filter((r) => r.url);
    // Kept shots first; only the rest open a browser.
    const fresh = [];
    for (const r of sites) {
      const kept = !args.fresh && cached(r.url);
      if (kept) { const dest = join(folder, shotName(r.url)); copyFileSync(kept, dest); shown.push({ ...r, img: dest }); } else fresh.push(r);
    }
    if (fresh.length) {
      const res = shoot(fresh.map((r) => r.url), folder);
      failed.push(...res.failed);
      mkdirSync(cacheDir, { recursive: true });
      for (const r of fresh) if (res.ok[r.url]) { copyFileSync(res.ok[r.url], join(cacheDir, shotName(r.url))); shown.push({ ...r, img: res.ok[r.url] }); }
    }
    batch = spare.splice(0, Math.max(0, 3 - shown.length));
  }
  const picks = shown.slice(0, 3).map((r, i) => ({ n: i + 1, title: r.title ?? host(r.url ?? r.file), url: r.url, file: r.file, why: r.why, differs: r.differs, motion: r.motion, ours: Boolean(r.ours), img: r.img, link: shotLink(r.title ?? host(r.url ?? r.file), r.img) }));
  writeFileSync(join(out, 'references.json'), JSON.stringify(picks, null, 1));
  console.log(JSON.stringify({ ok: picks.length > 0, family, label: FAMILIES[family]?.label ?? family, picks, failed }, null, 1));
  process.exit(picks.length ? 0 : 1);
} else if (cmd === 'check-sites') {
  // Every site on the list, shot fresh into the kept folder (one browser per family): which ones no longer work.
  const looks = JSON.parse(readFileSync(join(root, 'references', 'looks.json'), 'utf8'));
  // The landing-page effects' live examples too (references/effects.json): seasonal pages go stale.
  looks.effects = JSON.parse(readFileSync(join(root, 'references', 'effects.json'), 'utf8')).effects.map((e) => e.example);
  const out = resolve(args.out ?? cacheDir); mkdirSync(out, { recursive: true });
  const broken = []; let checked = 0;
  for (const [family, list] of Object.entries(looks).filter(([k]) => k[0] !== '$')) {
    const first = shoot(list.map((r) => r.url), out);
    // A slow page fails now and then: only a site that fails twice is reported.
    const again = list.map((r) => r.url).filter((u) => !first.ok[u]);
    const { failed } = again.length ? shoot(again, out) : { failed: [] };
    checked += list.length;
    broken.push(...failed.map((f) => ({ family, problem: f })));
  }
  console.log(JSON.stringify({ ok: broken.length === 0, checked, broken, folder: out }, null, 1));
  process.exit(broken.length ? 1 : 0);
} else if (cmd === 'make-sheet') {
  const tmp = mkdtempSync(join(tmpdir(), 'families-'));
  const keys = Object.keys(FAMILIES);
  for (const k of keys) writeFileSync(join(tmp, `${k}.html`), render(k, 'Your product'), 'utf8');
  const s = shots(['--serve', tmp, '--routes', keys.map((k) => `/${k}.html`).join(','), '--sizes', '1440x900']);
  if (!s.ok) { console.error(JSON.stringify(s)); process.exit(1); }
  const tiles = keys.map((k, i) => `<div class="t"><img src="${k}-html-1440x900.png"><p><b>${i + 1}</b> ${FAMILIES[k].label}<br><span>${FEELS[k]}</span></p></div>`).join('');
  writeFileSync(join(tmp, 'sheet.html'), `<!DOCTYPE html><html><head><meta charset="utf-8"><style>body{margin:0;padding:28px 32px;background:#f4f4f2;font:15px/1.35 system-ui,sans-serif;color:#1a1a1a}h1{font-size:22px;margin:0 0 18px}.g{display:grid;grid-template-columns:repeat(4,1fr);gap:22px}img{width:100%;aspect-ratio:16/10;object-fit:cover;object-position:top;border-radius:8px;border:1px solid #ddd;display:block}p{margin:8px 2px 0}b{display:inline-block;min-width:22px}span{color:#666;font-size:13px}</style></head><body><h1>How should it feel? Pick a number, or say “not sure”.</h1><div class="g">${tiles}</div></body></html>`, 'utf8');
  const r = shots(['--serve', tmp, '--routes', '/sheet.html', '--sizes', '1600x760']);
  if (!r.ok) { console.error(JSON.stringify(r)); process.exit(1); }
  mkdirSync(dirname(sheet), { recursive: true });
  copyFileSync(join(tmp, 'sheet-html-1600x760.png'), sheet);
  console.log(JSON.stringify({ ok: true, image: sheet }, null, 1));
} else {
  console.error('Usage: moodboard.mjs families | refs --family <key> [--refs <references.json>] [--out <folder>] [--fresh] | check-sites [--out <folder>] | make-sheet');
  process.exit(1);
}
