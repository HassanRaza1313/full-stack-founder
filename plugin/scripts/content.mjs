#!/usr/bin/env node
// The content library: every post, carousel, video and email as one unit (the words, the picture, the channel, its
// status), so nothing made gets lost and the founder sees it all on one page. Images are rendered from HTML in the
// brand's own colours and type, at each channel's size, by script.
//   node content.mjs add --channel linkedin|instagram|story|x|email|video --title "<title>" --copy <words.md> [--html <post.html> | --image <file>] [--campaign <name>] --media "<media folder>/<Name>" [--dir .]
//   node content.mjs status <id> draft|approved|posted [--url <the live post>] [--dir .]
//   node content.mjs list [--status draft] [--dir .]
//   node content.mjs page [--dir .]          (the library as a page, plus one image of it for the chat)
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fail, parseArgs, productDir } from './lib.mjs';

export const SIZES = { linkedin: '1080x1350', instagram: '1080x1350', story: '1080x1920', x: '1600x900', email: '1200x600', video: '1920x1080' };
const STATUSES = ['draft', 'approved', 'posted'];
const args = parseArgs();
const [cmd, ...rest] = args._;
const dir = resolve(args.dir ?? '.');
const here = dirname(fileURLToPath(import.meta.url));
const lib = join(productDir(dir), 'marketing', 'library.json');
// A damaged library is never read as an empty one: the next save would wipe every post in it.
const load = () => {
  if (!existsSync(lib)) return [];
  try { return JSON.parse(readFileSync(lib, 'utf8')); } catch (e) { return fail(`The list of your posts can't be read (${lib}): ${e.message}. Nothing was changed. Fix that line, then run this again.`); }
};
const save = (items) => { mkdirSync(dirname(lib), { recursive: true }); writeFileSync(lib, `${JSON.stringify(items, null, 1)}\n`, 'utf8'); };
const print = (o) => console.log(JSON.stringify(o, null, 1));
const today = new Date().toLocaleDateString('en-CA');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

if (cmd === 'add') {
  const channel = String(args.channel ?? '');
  if (!SIZES[channel] || !args.title || !args.copy) fail(`Usage: content.mjs add --channel ${Object.keys(SIZES).join('|')} --title "<title>" --copy <words.md> [--html <post.html> | --image <file>] [--campaign <name>] --media "<media folder>/<Name>"`);
  if (!existsSync(String(args.copy))) fail(`No words file at ${args.copy}.`);
  const items = load();
  const id = `${today}-${String(items.length + 1).padStart(3, '0')}`;
  let image = null;
  if (args.html || args.image) {
    if (!args.media) fail('--media is needed with a picture: pictures live in the media folder, not the repo.');
    const folder = join(String(args.media), 'Marketing', `${today}-${String(args.campaign ?? 'posts').replace(/[^a-z0-9-]+/gi, '-').toLowerCase()}`);
    mkdirSync(folder, { recursive: true });
    if (args.image) { image = join(folder, `${channel}-${id}${String(args.image).match(/\.\w+$/)?.[0] ?? '.png'}`); copyFileSync(String(args.image), image); }
    else {
      const html = resolve(String(args.html));
      const r = spawnSync(process.execPath, [join(here, 'shots.mjs'), '--serve', dirname(html), '--routes', `/${basename(html)}`, '--sizes', SIZES[channel], '--out', folder], { encoding: 'utf8' });
      const saved = (() => { try { return JSON.parse(r.stdout.slice(r.stdout.indexOf('{'))).saved?.[0]; } catch { return null; } })();
      if (!saved) fail(`The picture didn't render: ${r.stderr.trim().split('\n').pop() || 'no screenshot'}`);
      image = join(folder, `${channel}-${id}.png`);
      copyFileSync(join(folder, saved), image);
    }
  }
  const item = { id, date: today, channel, title: String(args.title), campaign: args.campaign ?? null, copy: relative(dir, resolve(String(args.copy))).replace(/\\/g, '/'), image, size: SIZES[channel], status: 'draft', url: null };
  items.push(item); save(items);
  print({ ok: true, added: item });
} else if (cmd === 'status') {
  const [id, status] = rest;
  if (!id || !STATUSES.includes(status)) fail('Usage: content.mjs status <id> draft|approved|posted [--url <the live post>]');
  const items = load(); const item = items.find((i) => i.id === id);
  if (!item) fail(`No item ${id} in the library.`);
  item.status = status; if (args.url) item.url = String(args.url); if (status === 'posted') item.posted = today;
  save(items); print({ ok: true, item });
} else if (cmd === 'list') {
  const items = load().filter((i) => !args.status || i.status === args.status);
  print({ ok: true, count: items.length, byStatus: Object.fromEntries(STATUSES.map((s) => [s, items.filter((i) => i.status === s).length])), items: items.map(({ id, channel, title, status }) => ({ id, channel, title, status })) });
} else if (cmd === 'page') {
  const items = load();
  const words = (p) => { try { return readFileSync(join(dir, p), 'utf8').replace(/^---[\s\S]*?---/, '').trim().slice(0, 600); } catch { return '(words file missing)'; } };
  const out = join(dir, '.artifacts', 'marketing');
  mkdirSync(out, { recursive: true });
  // Pictures are copied beside the page, so it works opened from disk and served for its screenshot.
  const pic = (i) => {
    if (!i.image || !existsSync(i.image)) return '';
    const name = `${i.id}-${basename(i.image)}`.replace(/[^\w.-]/g, '-');
    mkdirSync(join(out, 'img'), { recursive: true }); copyFileSync(i.image, join(out, 'img', name));
    return `img/${name}`;
  };
  // A video shows one of its own frames (with ffmpeg), as a browser's picture of the page can't play it.
  const isVideo = (i) => /\.(mp4|webm|mov)$/i.test(i.image);
  const still = (i) => {
    const name = pic(i).replace(/\.\w+$/, '-still.jpg');
    const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', '1', '-i', join(out, pic(i)), '-vf', 'thumbnail,scale=960:-2', '-frames:v', '1', join(out, name)]);
    return r.status === 0 ? name : '';
  };
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Content library</title><style>body{margin:0;padding:32px;background:#f5f5f3;color:#16161a;font:15px/1.45 system-ui,sans-serif}h1{margin:0 0 18px}
h2{margin:28px 0 12px;font-size:18px}.g{display:grid;grid-template-columns:repeat(3,1fr);gap:18px}.i{background:#fff;border-radius:10px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,.08)}
.i img,.i video{display:block;width:100%;aspect-ratio:4/5;object-fit:cover;background:#eee}.i video{object-fit:contain;background:#16161a}.c{padding:12px 14px}.m{color:#777;font-size:13px}.w{white-space:pre-wrap;margin:8px 0 0;font-size:14px;max-height:9.5em;overflow:hidden}</style></head><body>
<h1>Content library · ${items.length} piece${items.length === 1 ? '' : 's'}</h1>
${STATUSES.map((s) => { const list = items.filter((i) => i.status === s); return list.length ? `<h2>${s[0].toUpperCase() + s.slice(1)} (${list.length})</h2><div class="g">${list.map((i) => `<div class="i">${pic(i) ? (isVideo(i) ? `<video src="${esc(pic(i))}" poster="${esc(still(i))}" controls muted preload="none"></video>` : `<img src="${esc(pic(i))}" alt="">`) : ''}<div class="c"><b>${esc(i.title)}</b><div class="m">${esc(i.channel)} · ${esc(i.date)}${i.url ? ` · <a href="${esc(i.url)}">live</a>` : ''} · ${esc(i.id)}</div><p class="w">${esc(words(i.copy))}</p></div></div>`).join('')}</div>` : ''; }).join('')}
${items.length ? '' : '<p>Nothing yet. Say "write a LinkedIn post about …" to make the first one.</p>'}</body></html>`;
  writeFileSync(join(out, 'library.html'), html, 'utf8');
  const r = spawnSync(process.execPath, [join(here, 'shots.mjs'), '--serve', out, '--routes', '/library.html', '--sizes', `1440x${200 + Math.max(1, Math.ceil(items.length / 3)) * 760}`, '--out', out], { encoding: 'utf8' });
  const saved = (() => { try { return JSON.parse(r.stdout.slice(r.stdout.indexOf('{'))).saved?.[0]; } catch { return null; } })();
  print({ ok: true, page: join(out, 'library.html'), image: saved ? join(out, saved) : null, count: items.length });
} else {
  fail('Usage: content.mjs add|status|list|page (see the top of this file)');
}
