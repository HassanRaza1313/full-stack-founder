#!/usr/bin/env node
// "Show my brand kit": one page made from the brand files the brand step saved (logo, colours with their codes, type,
// voice, the guide's do and don't), plus one image of it for the chat. Remade whenever a brand file changes, so the
// founder always sees the current kit and can say "change the colours" from there.
//   node brandkit.mjs [--dir .] [--media "<media folder>/<Name>"]
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs, productDir } from './lib.mjs';

const args = parseArgs();
const dir = resolve(args.dir ?? '.');
const knowledge = productDir(dir);
const here = dirname(fileURLToPath(import.meta.url));
const read = (p) => { try { return readFileSync(p, 'utf8'); } catch { return ''; } };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const brand = join(knowledge, 'brand');
const services = (() => { try { return JSON.parse(read(join(knowledge, 'services.json'))); } catch { return {}; } })();
const name = read(join(dir, 'README.md')).match(/^#\s+(.+)$/m)?.[1].trim() ?? basename(dir);

/** The picked part of a brand file: everything before an "Options" or "Alternatives" heading. */
const picked = (md) => md.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '').split(/^#{2,3}[^\n]*\b(?:options|alternatives|considered)\b/im)[0];
/** Colour lines with a hex code: "- **Primary** #1f6feb: buttons and links" → { name, hex, use }. */
export function colours(md) {
  return picked(md).split('\n').map((l) => l.match(/^\s*[-*|]?\s*\**([^#*|:]{1,40}?)\**\s*[:|—-]?\s*`?(#[0-9a-f]{6}|#[0-9a-f]{3})\b`?\s*[:|—-]?\s*(.*)$/i))
    .filter(Boolean).map((m) => ({ name: m[1].trim(), hex: m[2], use: m[3].replace(/\|/g, ' ').trim() }));
}
/** "Display: Fraunces", "- **Body** — Inter, 16px", "Headings: **Inter**" or "| Body | Inter |" → { role, font }. */
export function fonts(md) {
  return picked(md).split('\n').map((l) => l.match(/^\s*[-*|]?\s*\**(Display|Headings?|Titles?|Body|Text|UI|Labels?|Mono|Code)\**(?:\s+(?:font|face|typeface))?\s*[:—|-]\s*[*`]*([A-Z][A-Za-z0-9 ]{1,30}?)[*`]*(?=\s*[,(.;|]|\s+\d+\s*(?:px|pt|rem|em|\/)|\s*$)/))
    .filter(Boolean).map((m) => ({ role: m[1], font: m[2].trim() }));
}
/** The title colour: the darkest picked colour, so the name reads on the white page. */
export function inkOf(cs) {
  const lum = (hex) => { const h = hex.length === 4 ? hex.slice(1).split('').map((c) => c + c).join('') : hex.slice(1); return [0, 2, 4].reduce((s, i, k) => s + parseInt(h.slice(i, i + 2), 16) * [0.2126, 0.7152, 0.0722][k], 0); };
  return cs.length ? cs.reduce((a, b) => (lum(b.hex) < lum(a.hex) ? b : a)).hex : '#111111';
}
const section = (md, title) => md.match(new RegExp(`^#{2,3}\\s+${title}[^\\n]*\\n([\\s\\S]*?)(?=^#{1,3}\\s|$(?![\\s\\S]))`, 'mi'))?.[1].trim() ?? '';
const mdLite = (md) => md.split(/\n{2,}/).map((b) => (/^\s*[-*] /m.test(b) ? `<ul>${b.split('\n').filter((l) => /^\s*[-*] /.test(l)).map((l) => `<li>${esc(l.replace(/^\s*[-*] /, '').replace(/\*\*/g, ''))}</li>`).join('')}</ul>` : `<p>${esc(b.replace(/\*\*/g, '').replace(/^#+\s*/, ''))}</p>`)).join('');

const isMain = process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop());
if (isMain) {
// The logo: SVGs inline, small PNGs as data, from the public folder and the media folder's Brand/.
const logoDirs = [services.paths?.public && join(dir, services.paths.public), join(dir, 'apps', 'web', 'public'), args.media && join(String(args.media), 'Brand')].filter((d) => d && existsSync(d));
const logos = logoDirs.flatMap((d) => readdirSync(d).filter((f) => /logo|wordmark|mark|icon/i.test(f) && /\.(svg|png)$/i.test(f)).map((f) => join(d, f)))
  .filter((f, i, a) => a.findIndex((g) => basename(g) === basename(f)) === i).slice(0, 4)
  .map((f) => (extname(f).toLowerCase() === '.svg' ? read(f).replace(/<\?xml[^>]*>/, '') : statSync(f).size < 400_000 ? `<img alt="" src="data:image/png;base64,${readFileSync(f).toString('base64')}">` : ''))
  .filter(Boolean);
const cs = colours(read(join(brand, 'colours.md')));
const fs = fonts(read(join(brand, 'type.md')));
const voice = section(read(join(dir, '.agents', 'product-marketing.md')), 'Voice') || section(read(join(brand, 'guidelines.md')), 'Voice');
const guide = read(join(brand, 'guidelines.md'));
const doList = section(guide, 'Do\\b'); const dontList = section(guide, "Don'?t");
const ink = inkOf(cs);
const webFonts = [...new Set(fs.map((f) => f.font))].filter((f) => !/^(system|sans serif|serif|monospace)\b/i.test(f));
const fontLink = webFonts.length ? `<link href="https://fonts.googleapis.com/css2?${webFonts.map((f) => `family=${f.replace(/ /g, '+')}:wght@400;700`).join('&')}&display=swap" rel="stylesheet">` : '';
const missing = [!logos.length && 'logo', !cs.length && 'colours', !fs.length && 'type', !voice && 'voice', !guide && 'brand guide'].filter(Boolean);

const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(name)} · brand kit</title>${fontLink}
<style>body{margin:0;background:#fff;color:#16161a;font:16px/1.5 system-ui,sans-serif}main{max-width:1100px;margin:0 auto;padding:40px 24px}
h1{font-size:40px;margin:0 0 4px}h2{font-size:20px;margin:40px 0 14px;padding-top:18px;border-top:1px solid #e6e6e6}.s{color:#666;margin:0}
.logos{display:flex;flex-wrap:wrap;gap:20px}.logo{border:1px solid #eee;border-radius:10px;padding:28px;min-width:200px;display:grid;place-items:center}.logo svg,.logo img{max-height:90px;max-width:260px}
.sw{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:14px}.c{border:1px solid #eee;border-radius:10px;overflow:hidden}.c i{display:block;height:90px}.c div{padding:10px 12px;font-size:14px}.c b{display:block}
.f{display:grid;gap:14px}.f div{border:1px solid #eee;border-radius:10px;padding:16px 18px}.f span{color:#777;font-size:13px}.f p{margin:4px 0 0;font-size:30px;line-height:1.2}
.two{display:grid;grid-template-columns:1fr 1fr;gap:24px}.do{border-left:4px solid #1a7f37;padding-left:14px}.dont{border-left:4px solid #c0362c;padding-left:14px}.gap{color:#a15c00}</style></head>
<body><main><h1 style="color:${esc(ink)}">${esc(name)}</h1><p class="s">Brand kit, made from the brand files on ${new Date().toLocaleDateString('en-CA')}. Say "change the colours", "a new logo" or "change the voice" to change it.</p>
${missing.length ? `<p class="gap">Not made yet: ${missing.join(', ')}. Say "brand it" to make them.</p>` : ''}
${logos.length ? `<h2>Logo</h2><div class="logos">${logos.map((l) => `<div class="logo">${l}</div>`).join('')}</div>` : ''}
${cs.length ? `<h2>Colours</h2><div class="sw">${cs.map((c) => `<div class="c"><i style="background:${esc(c.hex)}"></i><div><b>${esc(c.name)}</b>${esc(c.hex)}${c.use ? `<br>${esc(c.use)}` : ''}</div></div>`).join('')}</div>` : ''}
${fs.length ? `<h2>Type</h2><div class="f">${fs.map((f) => `<div><span>${esc(f.role)} · ${esc(f.font)}</span><p style="font-family:'${esc(f.font)}',system-ui">${esc(name)}: the quick brown fox</p></div>`).join('')}</div>` : ''}
${voice ? `<h2>Voice</h2>${mdLite(voice)}` : ''}
${doList || dontList ? `<h2>Do and don't</h2><div class="two"><div class="do">${mdLite(doList)}</div><div class="dont">${mdLite(dontList)}</div></div>` : ''}
</main></body></html>`;
mkdirSync(brand, { recursive: true });
writeFileSync(join(brand, 'kit.html'), html, 'utf8');
// The picture is for the chat only: it goes to .artifacts/ (not committed); the page is the kit.
const shotDir = join(dir, '.artifacts', 'brand');
const shot = spawnSync(process.execPath, [join(here, 'shots.mjs'), '--serve', brand, '--routes', '/kit.html', '--sizes', '1280x1600', '--out', shotDir], { encoding: 'utf8' });
const saved = (() => { try { return JSON.parse(shot.stdout.slice(shot.stdout.indexOf('{'))).saved?.[0]; } catch { return null; } })();
console.log(JSON.stringify({ ok: true, page: join(brand, 'kit.html'), image: saved ? join(shotDir, saved) : null, has: { logo: logos.length, colours: cs.length, type: fs.length, voice: Boolean(voice), guide: Boolean(guide) }, missing }, null, 1));
}
