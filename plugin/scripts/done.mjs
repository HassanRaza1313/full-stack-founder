#!/usr/bin/env node
// Checks that a stage really finished, from the files it must leave behind (references/stages.md), so a step can't
// be skipped by accident: the chat runs this before closing a stage and does whatever it lists.
//   node done.mjs design|build|verify [--dir .]
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fail, parseArgs, productDir } from './lib.mjs';

const args = parseArgs();
const [stage] = args._;
const dir = resolve(args.dir ?? '.');
if (!['design', 'build', 'verify'].includes(stage)) fail('Usage: done.mjs design|build|verify [--dir .]');
const knowledge = productDir(dir);
const read = (p) => { try { return readFileSync(p, 'utf8'); } catch { return ''; } };
const missing = [];
const need = (ok, what, todo) => { if (!ok) missing.push({ what, do: todo }); };

// Every file under a folder (bounded), for the screenshot and summary searches.
const walk = (root, depth = 4) => {
  if (!existsSync(root) || depth < 0) return [];
  return readdirSync(root, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(root, e.name), depth - 1) : [join(root, e.name)]));
};
const artifacts = join(dir, '.artifacts');
const week = Date.now() - 7 * 24 * 3600 * 1000;
const recent = (f) => statSync(f).mtimeMs > week;

if (stage === 'design') {
  const design = read(join(dir, 'DESIGN.md'));
  for (const h of ['Tokens', 'Components', 'Screens']) need(new RegExp(`^## ${h}\\b`, 'm').test(design), `DESIGN.md has a "## ${h}" section`, 'design brief A (the contract)');
  const critique = read(join(artifacts, 'design', 'critique.md'));
  need(Boolean(critique), 'the critique was written (.artifacts/design/critique.md)', 'design brief C (the critique), with fresh screenshots');
  need(/^Applied:/m.test(critique), 'the critique\'s fixes were applied (its last line "Applied: …")', 'design brief B, "apply the fix list"');
  need(walk(artifacts).some((f) => /[\\/]shots[\\/].+\.png$/i.test(f) && recent(f)), 'screenshots from this week (.artifacts/…/shots/)', 'shots.mjs, as brief C says');
}

if (stage === 'build') {
  need(existsSync(join(artifacts, 'build', 'context.md')), 'the context pack (.artifacts/build/context.md)', 'context-pack.mjs');
  const tickets = existsSync(join(artifacts, 'build', 'tickets')) ? readdirSync(join(artifacts, 'build', 'tickets')).filter((f) => f.endsWith('.md')) : [];
  need(tickets.length > 0, 'the skeleton wrote a packet per ticket (.artifacts/build/tickets/)', 'build brief: the skeleton');
  need(existsSync(join(artifacts, 'build', 'review.md')), 'the review was written (.artifacts/build/review.md)', 'build brief: the review');
  need(/^stage: building\b/m.test(read(join(knowledge, 'STATE.md'))), 'STATE.md says "stage: building"', 'state.mjs set stage=building');
}

if (stage === 'verify') {
  const summaries = walk(artifacts).filter((f) => /[\\/]verify[\\/]summary\.json$/.test(f) && recent(f));
  need(summaries.length > 0, 'the scripted checks ran this week (verify.mjs summary)', 'verify.mjs');
  const audits = [join(knowledge, 'audits'), join(dir, 'audits')].flatMap((a) => (existsSync(a) ? readdirSync(a).map((f) => join(a, f)) : []));
  need(audits.some((f) => /qa-\d{4}-\d\d-\d\d\.md$/.test(f) && recent(f)), 'a QA summary from this week (audits/qa-<date>.md)', 'verify brief: QA');
  need(audits.some((f) => /security-\d{4}-\d\d-\d\d\.md$/.test(f) && recent(f)), 'a security summary from this week (audits/security-<date>.md)', 'verify brief: security');
}

// Every stage ends saved: nothing changed or new outside .artifacts/ (raw output, gitignored).
const git = spawnSync('git', ['status', '--porcelain', '--untracked-files=all'], { cwd: dir, encoding: 'utf8' });
if (git.status === 0) {
  const loose = git.stdout.split(/\r?\n/).filter(Boolean).map((l) => l.slice(3).replace(/^"|"$/g, '')).filter((p) => !p.startsWith('.artifacts/'));
  need(loose.length === 0, `the stage's work is committed (${loose.length} file${loose.length === 1 ? '' : 's'} not saved: ${loose.slice(0, 5).join(', ')}${loose.length > 5 ? '…' : ''})`, 'commit those files (git add them by name), unless one shouldn\'t be kept: then delete it or add it to .gitignore');
}

console.log(JSON.stringify({ ok: missing.length === 0, stage, missing }, null, 1));
process.exit(missing.length ? 1 : 0);
