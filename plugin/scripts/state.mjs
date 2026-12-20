#!/usr/bin/env node
// Updates a product's STATE.md lines, refreshes its index and commits only the named files, in one call, so a step's
// bookkeeping is one turn instead of four.
//   node state.mjs set stage=building "next=say: verify it" [--dir .] [--commit "<message>"] [--add path,path]
import { existsSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fail, parseArgs, productDir, run } from './lib.mjs';

const args = parseArgs();
const [cmd, ...pairs] = args._;
const dir = resolve(args.dir ?? '.');
if (cmd !== 'set' || !pairs.length) fail('Usage: state.mjs set key=value [key=value…] [--dir .] [--commit "<message>"] [--add path,path]');
const knowledge = productDir(dir);
const file = join(knowledge, 'STATE.md');
if (!existsSync(file)) fail(`No STATE.md in ${knowledge}.`);

const lines = readFileSync(file, 'utf8').split(/\r?\n/);
// The header is the block of "key: value" lines before the first blank line or heading.
let end = lines.findIndex((l) => !l.trim() || l.startsWith('#'));
if (end < 0) end = lines.length;
const changed = {};
// Department keys (product, design, engineering, security, ship, growth) each keep one line under "## Departments":
// the page the CEO reads instead of each department's files.
const DEPTS = { product: 'Product', design: 'Design', engineering: 'Engineering', security: 'Security', ship: 'Ship', growth: 'Growth' };
// Growth holds three parts ("brand kit … · content … · leads …"), each set by its own skill: an update replaces only
// the parts it names and keeps the others.
function mergeGrowth(current, value) {
  const parts = (s) => s.split(' · ').reduce((acc, seg) => {
    const key = seg.match(/^(brand kit|content|leads)\b/i)?.[1].toLowerCase();
    if (key || !acc.length) acc.push({ key: key ?? '', text: seg }); else acc.at(-1).text += ` · ${seg}`;
    return acc;
  }, []);
  const next = parts(value);
  if (next.some((p) => !p.key)) return value;
  const merged = parts(current).map((p) => next.find((n) => n.key === p.key) ?? p);
  for (const n of next) if (!merged.some((p) => p.key === n.key)) merged.push(n);
  return merged.map((p) => p.text).join(' · ');
}
function setDept(label, value) {
  let head = lines.findIndex((l) => /^## Departments\b/.test(l));
  const line = `- **${label}:** ${value}`;
  if (head < 0) { lines.splice(end, 0, '', '## Departments', '', line); return; }
  let next = lines.findIndex((l, n) => n > head && l.startsWith('#'));
  if (next < 0) next = lines.length;
  const bullets = [];
  for (let n = head + 1; n < next; n++) if (lines[n].startsWith('- **')) bullets.push(n);
  const same = bullets.find((n) => lines[n].startsWith(`- **${label}:**`));
  if (same !== undefined) { lines[same] = label === 'Growth' ? `- **${label}:** ${mergeGrowth(lines[same].slice(lines[same].indexOf(':**') + 3).trim(), value)}` : line; return; }
  if (bullets.length) lines.splice(bullets.at(-1) + 1, 0, line);
  else lines.splice(head + 1, 0, '', line);
}
for (const p of pairs) {
  const i = p.indexOf('=');
  if (i < 1) fail(`"${p}" isn't key=value`);
  const key = p.slice(0, i).trim(); const value = p.slice(i + 1).trim();
  if (DEPTS[key.toLowerCase()]) { setDept(DEPTS[key.toLowerCase()], value); changed[key] = value; continue; }
  const at = lines.slice(0, end).findIndex((l) => l.startsWith(`${key}:`));
  if (at >= 0) lines[at] = `${key}: ${value}`; else { lines.splice(end, 0, `${key}: ${value}`); end++; }
  changed[key] = value;
  // The same next step under "Where I left off": it kept the template's "spec it" long after the build (E1, C11).
  if (key === 'next') { const n = lines.findIndex((l) => l.startsWith('- **Next step:**')); if (n >= 0) lines[n] = `- **Next step:** ${value}`; }
}
writeFileSync(file, lines.join('\n'), 'utf8');

const here = dirname(fileURLToPath(import.meta.url));
// Real paths on both sides: temp folders have two spellings on macOS (/var, /private/var) and Windows (short names).
const real = (p) => (p && existsSync(p) ? realpathSync.native(p) : p);
const repoOf = (p) => real(run('git', ['-C', p, 'rev-parse', '--show-toplevel'], { capture: true, allowFail: true }).out.trim());
const top = repoOf(dirname(file));
if (top) run('node', [join(here, 'index.mjs'), existsSync(join(dir, 'product')) ? dir : top], { capture: true, allowFail: true });

let commit = null;
if (args.commit && top) {
  const extra = typeof args.add === 'string' ? args.add.split(',').map((s) => resolve(dir, s.trim())) : [];
  const index = join(knowledge, 'INDEX.md');
  const paths = [file, ...(existsSync(index) ? [index] : []), ...extra].map((p) => relative(top, real(p)).replace(/\\/g, '/'));
  run('git', ['-C', top, 'add', '--', ...paths], { capture: true });
  const staged = run('git', ['-C', top, 'diff', '--cached', '--name-only'], { capture: true }).out.trim();
  if (staged) { run('git', ['-C', top, 'commit', '-q', '-m', String(args.commit)], { capture: true }); commit = run('git', ['-C', top, 'rev-parse', '--short', 'HEAD'], { capture: true }).out.trim(); }
}
console.log(JSON.stringify({ ok: true, state: relative(dir, file).replace(/\\/g, '/') || file, changed, commit }, null, 1));
