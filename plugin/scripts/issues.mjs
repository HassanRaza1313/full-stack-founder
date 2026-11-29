#!/usr/bin/env node
// Files findings as GitHub issues in one call, with duplicates found by code: a finding whose title matches an open
// issue becomes a comment on it instead. Used by verify, listen and support, so the chat doesn't file them one by one.
//   node issues.mjs file --repo owner/name --findings <file.json> [--dry]
// findings.json: [{ "title": "[P2] Shift labels garbled", "body": "...", "labels": ["type:bug"] }, ...]
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fail, parseArgs, run } from './lib.mjs';

const args = parseArgs();
const [cmd] = args._;
if (cmd !== 'file' || !args.repo || !args.findings) fail('Usage: issues.mjs file --repo owner/name --findings <file.json> [--dry]');
let findings;
try { findings = JSON.parse(readFileSync(args.findings, 'utf8')); } catch (e) { fail(`Can't read ${args.findings}: ${e.message}`); }
if (!Array.isArray(findings)) fail('findings must be a JSON array of { title, body, labels }');

// Titles compared without the [P1] tag, case, punctuation or extra spaces.
const norm = (t) => String(t).toLowerCase().replace(/^\s*\[p\d\]\s*/, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
const open = JSON.parse(run('gh', ['issue', 'list', '--repo', args.repo, '--state', 'open', '--limit', '300', '--json', 'number,title'], { capture: true }).out || '[]');
const byTitle = new Map(open.map((i) => [norm(i.title), i]));
const bodyFile = (text) => { const f = join(tmpdir(), `founder-issue-${process.pid}-${Math.random().toString(36).slice(2)}.md`); writeFileSync(f, text ?? '', 'utf8'); return f; };

const created = []; const commented = []; const skipped = [];
for (const f of findings) {
  if (!f?.title) { skipped.push({ why: 'no title' }); continue; }
  const key = norm(f.title);
  const dup = byTitle.get(key) ?? open.find((i) => { const n = norm(i.title); return key.length > 12 && (n.includes(key) || key.includes(n)); });
  if (args.dry) { (dup ? commented : created).push({ title: f.title, ...(dup && { number: dup.number }) }); continue; }
  const file = bodyFile(dup ? `Seen again:\n\n${f.body ?? ''}` : f.body);
  try {
    if (dup) {
      run('gh', ['issue', 'comment', String(dup.number), '--repo', args.repo, '--body-file', file], { capture: true });
      commented.push({ title: f.title, number: dup.number });
    } else {
      const labels = (f.labels ?? []).flatMap((l) => ['--label', l]);
      const url = run('gh', ['issue', 'create', '--repo', args.repo, '--title', f.title, '--body-file', file, ...labels], { capture: true }).out.trim();
      created.push({ title: f.title, url });
      byTitle.set(key, { number: Number(url.split('/').pop()), title: f.title });
    }
  } finally { rmSync(file, { force: true }); }
}
console.log(JSON.stringify({ created, commented, skipped, ...(args.dry && { dry: true }) }, null, 1));
