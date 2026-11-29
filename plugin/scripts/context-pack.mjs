#!/usr/bin/env node
// A one-page brief of the repo for the agents doing tickets, written once so each agent reads it instead of exploring:
// the commands, where things live, the folder layout, and for the files a ticket touches, what each one exports.
//   node context-pack.mjs [--dir .] [--files a.ts,b.ts] [--out .artifacts/build/context.md]
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { parseArgs, productDir } from './lib.mjs';

const args = parseArgs();
const dir = resolve(args.dir ?? '.');
const out = resolve(dir, args.out ?? join('.artifacts', 'build', 'context.md'));
const services = (() => { try { return JSON.parse(readFileSync(join(productDir(dir), 'services.json'), 'utf8')); } catch { return {}; } })();
const files = spawnSync('git', ['-C', dir, 'ls-files', '-co', '--exclude-standard'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }).stdout.split(/\r?\n/).filter(Boolean);

// Folder layout: the top two levels with how many files each holds.
const counts = new Map();
for (const f of files) { const parts = f.split('/'); const key = parts.length > 2 ? `${parts[0]}/${parts[1]}/` : parts.length === 2 ? `${parts[0]}/` : '.'; counts.set(key, (counts.get(key) ?? 0) + 1); }

const exportsOf = (file) => {
  let text; try { text = readFileSync(join(dir, file), 'utf8'); } catch { return null; }
  const names = new Set();
  const js = /^\s*export\s+(?:default\s+)?(?:async\s+)?(?:function\*?|const|let|class|type|interface|enum)\s+([A-Za-z0-9_$]+)/gm;
  const py = /^(?:async\s+)?(?:def|class)\s+([A-Za-z0-9_]+)/gm;
  const sql = /^\s*create\s+(?:table|view|function|policy)\s+(?:if not exists\s+)?([\w."]+)/gim;
  for (const re of /\.py$/.test(file) ? [py] : /\.sql$/.test(file) ? [sql] : [js]) for (const m of text.matchAll(re)) names.add(m[1]);
  if (/^\s*export\s+default\b/m.test(text) && !names.size) names.add('default');
  return { lines: text.split(/\r?\n/).length, names: [...names].slice(0, 15) };
};
const wanted = typeof args.files === 'string' ? args.files.split(',').map((s) => s.trim()).filter(Boolean) : [];

const md = [
  '# Context pack', '',
  'Read this instead of exploring the repo. Open a file below only to change it, or to check one thing.', '',
  '## Commands', '',
  ...Object.entries(services.commands ?? {}).map(([k, v]) => `- ${k}: \`${v}\``),
  ...(Object.keys(services.commands ?? {}).length ? [] : ['- none recorded in services.json']), '',
  '## Where things live', '',
  ...Object.entries(services.paths ?? {}).map(([k, v]) => `- ${k}: \`${v}\``),
  ...(existsSync(join(dir, 'DESIGN.md')) ? ['- design contract: `DESIGN.md`'] : []),
  ...(existsSync(join(dir, 'docs', 'engineering.md')) ? ['- engineering rules: `docs/engineering.md`'] : []), '',
  '## Layout', '',
  ...[...counts].sort().slice(0, 40).map(([k, n]) => `- \`${k}\` ${n} file${n === 1 ? '' : 's'}`), '',
  ...(wanted.length ? ['## The files this work touches', '', ...wanted.map((f) => {
    const e = exportsOf(f);
    return e ? `- \`${f}\` (${e.lines} lines)${e.names.length ? `: ${e.names.join(', ')}` : ''}` : `- \`${f}\` (new file)`;
  }), ''] : []),
];
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, md.join('\n'), 'utf8');
console.log(JSON.stringify({ ok: true, out: out.slice(dir.length + 1).replace(/\\/g, '/'), lines: md.length, files: wanted.length }));
