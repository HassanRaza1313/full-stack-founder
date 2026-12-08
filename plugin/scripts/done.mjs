#!/usr/bin/env node
// Checks that a stage really finished, from the files it must leave behind (references/stages.md), so a step can't
// be skipped by accident: the chat runs this before closing a stage and does whatever it lists.
//   node done.mjs plan|design|build|verify [--dir .]   (plan: --dir is the idea's folder or the product repo)
//   node done.mjs build --next [--dir .]               (where a build that stopped partway carries on)
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fail, parseArgs, productDir } from './lib.mjs';

const args = parseArgs();
const [stage] = args._;
const dir = resolve(args.dir ?? '.');
if (!['plan', 'design', 'build', 'verify'].includes(stage)) fail('Usage: done.mjs plan|design|build|verify [--dir .]');
const knowledge = stage === 'plan' ? dir : productDir(dir);
const read = (p) => { try { return readFileSync(p, 'utf8').replace(/^﻿/, ''); } catch { return ''; } };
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

if (stage === 'plan') {
  const file = [join(dir, 'plan.md'), join(dir, 'product', 'plan.md')].find((f) => existsSync(f));
  const plan = file ? read(file) : '';
  need(Boolean(plan), 'the plan was written (plan.md)', 'the plan step: one architect with references/plan.md');
  if (plan) {
    for (const h of ["Who it's for", 'The problem and the promise', 'Why it wins', 'The first version', 'Price and the money', 'Risks', 'Still untested', 'Changed from your idea'])
      need(new RegExp(`^## ${h}\\b`, 'm').test(plan), `plan.md has a "## ${h}" section`, 'the plan agent, one edit');
    const words = plan.replace(/^---[\s\S]*?---/, '').split(/\s+/).filter(Boolean).length;
    need(words <= 1000, `plan.md fits two pages (${words} words, at most about 900)`, 'the plan agent: cut it to two pages');
    need(/^approved:\s*\d{4}-\d\d-\d\d/m.test(plan), 'the founder approved the plan (approved: <date>)', 'show the plan; on their yes, set approved: <today>');
  }
}

if (stage === 'design') {
  need(existsSync(join(artifacts, 'design', 'references.md')), "the founder's look and feel was asked (.artifacts/design/references.md)", 'design step 0, look and feel (references.md)');
  const design = read(join(dir, 'DESIGN.md'));
  for (const h of ['Tokens', 'Components', 'Screens']) need(new RegExp(`^## ${h}\\b`, 'm').test(design), `DESIGN.md has a "## ${h}" section`, 'design brief A (the contract)');
  const critique = read(join(artifacts, 'design', 'critique.md'));
  need(Boolean(critique), 'the critique was written (.artifacts/design/critique.md)', 'design brief C (the critique), with fresh screenshots');
  need(/^Applied:/m.test(critique), 'the critique\'s fixes were applied (its last line "Applied: …")', 'design brief B, "apply the fix list"');
  // The fixes were looked at after they were made: the newest Applied line names a re-shoot in design/after/, newer than
  // the critique's own shot of that screen.
  const applied = (critique.match(/^Applied:.*$/gm) ?? []).pop() ?? '';
  const named = applied.match(/checked:\s*`?([^\s`),;]+)/)?.[1] ?? '';
  const shot = /^\.artifacts[\\/]design[\\/]after[\\/].+\.png$/i.test(named) ? resolve(dir, named) : '';
  // The critique's shots are in .artifacts/<date>/shots/ (evidence folders hold later proof shots: not compared).
  const before = shot ? walk(artifacts).filter((f) => /\.artifacts[\\/]\d{4}-\d\d-\d\d[\\/]shots[\\/]/.test(f) && f.split(/[\\/]/).pop() === shot.split(/[\\/]/).pop()) : [];
  const fresh = Boolean(shot) && existsSync(shot) && before.every((f) => statSync(f).mtimeMs < statSync(shot).mtimeMs);
  need(!applied || /checked:\s*no visual fixes/i.test(applied) || fresh, 'the fixes were checked on screen after they were made ("Applied: …; checked: .artifacts/design/after/<image>", newer than the critique\'s shot)', 'design brief B: the 390 px re-shoot with shots.mjs --start --out .artifacts/design/after, then name it on the Applied line');
  need(walk(artifacts).some((f) => /[\\/]shots[\\/].+\.png$/i.test(f) && recent(f)), 'screenshots from this week (.artifacts/…/shots/)', 'shots.mjs, as brief C says');
}

// build --next: where a build that stopped partway (a usage limit, a closed laptop) carries on, from what it left behind.
if (stage === 'build' && args.next) {
  const b = join(artifacts, 'build');
  const packets = existsSync(join(b, 'tickets')) ? readdirSync(join(b, 'tickets')).filter((f) => f.endsWith('.md')).sort() : [];
  const open = packets.filter((t) => !/^status:\s*PASS\b/m.test(read(join(b, 'evidence', t))));
  const next = !packets.length ? { step: 'skeleton', say: 'nothing built yet: start with the skeleton' }
    : open.length ? { step: 'ticket', packet: `.artifacts/build/tickets/${open[0]}`, say: `${packets.length - open.length} of ${packets.length} tickets done: carry on with ${open[0]}` }
    : !existsSync(join(b, 'review.md')) ? { step: 'review', say: 'every ticket done: the review is next' }
    : { step: 'finish', say: 'reviewed: apply its fixes if any are open, then steps 4 to 6' };
  console.log(JSON.stringify(next, null, 1));
  process.exit(0);
}

if (stage === 'build') {
  need(existsSync(join(artifacts, 'build', 'context.md')), 'the context pack (.artifacts/build/context.md)', 'context-pack.mjs');
  const tickets = existsSync(join(artifacts, 'build', 'tickets')) ? readdirSync(join(artifacts, 'build', 'tickets')).filter((f) => f.endsWith('.md')) : [];
  need(tickets.length > 0, 'the skeleton wrote a packet per ticket (.artifacts/build/tickets/)', 'build brief: the skeleton');
  need(existsSync(join(artifacts, 'build', 'plan-review.md')), 'the engineering plan review was written (.artifacts/build/plan-review.md)', 'build brief: the skeleton (its plan review comes first)');
  need(existsSync(join(dir, 'docs', 'threat-model.md')), 'the threat model exists (docs/threat-model.md)', 'spec step: the threat model');
  const verifySkill = read(join(dir, '.claude', 'skills', 'verify-app', 'SKILL.md'));
  need(Boolean(verifySkill), "the product's verification skill exists (.claude/skills/verify-app/SKILL.md)", 'verify-skill.mjs --dir .');
  need(!verifySkill || !/^- \(to fill\)/m.test(verifySkill), 'the verification skill lists the key flows (no "(to fill)" left)', 'verify-skill.mjs --dir . --flows .artifacts/build/flows.md (the skeleton writes the flows)');
  // Proof per ticket: a PASS evidence file for every packet (pstack's rule: nothing is done on an agent's word).
  const evidence = join(artifacts, 'build', 'evidence');
  const unproven = tickets.filter((t) => !/^status:\s*PASS\b/m.test(read(join(evidence, t))));
  need(tickets.length === 0 || unproven.length === 0, `every ticket has its proof (status: PASS in .artifacts/build/evidence/; missing or not passing: ${unproven.slice(0, 5).join(', ')})`, 'build brief: the ticket, for each one listed');
  need(existsSync(join(artifacts, 'build', 'review.md')), 'the review was written (.artifacts/build/review.md)', 'build brief: the review');
  need(/^stage: building\b/m.test(read(join(knowledge, 'STATE.md'))), 'STATE.md says "stage: building"', 'state.mjs set stage=building');
}

if (stage === 'verify') {
  const summaries = walk(artifacts).filter((f) => /[\\/]verify[\\/]summary\.json$/.test(f) && recent(f));
  need(summaries.length > 0, 'the scripted checks ran this week (verify.mjs summary)', 'verify.mjs');
  const audits = [join(knowledge, 'audits'), join(dir, 'audits')].flatMap((a) => (existsSync(a) ? readdirSync(a).map((f) => join(a, f)) : []));
  need(audits.some((f) => /qa-\d{4}-\d\d-\d\d\.md$/.test(f) && recent(f)), 'a QA summary from this week (audits/qa-<date>.md)', 'verify brief: QA');
  need(audits.some((f) => /security-\d{4}-\d\d-\d\d\.md$/.test(f) && recent(f)), 'a security summary from this week (audits/security-<date>.md)', 'verify brief: security');
  // The attack scan applies to anything with an address to scan.
  const services = (() => { try { return JSON.parse(read(join(knowledge, 'services.json'))); } catch { return {}; } })();
  if (services.commands?.url) {
    const last = summaries.sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs).map((f) => { try { return JSON.parse(read(f)); } catch { return {}; } }).find((j) => j.steps);
    const zap = last?.steps?.find((x) => x.name === 'zap');
    need(Boolean(zap?.ran), "the attack scan of the running app ran (zap in verify.mjs's summary)", 'start Docker and the app, then verify.mjs --only zap');
  }
}

// Every stage ends saved: nothing changed or new outside .artifacts/ (raw output, gitignored).
const git = stage === 'plan' ? { status: 1 } : spawnSync('git', ['status', '--porcelain', '--untracked-files=all'], { cwd: dir, encoding: 'utf8' });
if (git.status === 0) {
  const loose = git.stdout.split(/\r?\n/).filter(Boolean).map((l) => l.slice(3).replace(/^"|"$/g, '')).filter((p) => !p.startsWith('.artifacts/'));
  need(loose.length === 0, `the stage's work is committed (${loose.length} file${loose.length === 1 ? '' : 's'} not saved: ${loose.slice(0, 5).join(', ')}${loose.length > 5 ? '…' : ''})`, 'commit those files (git add them by name), unless one shouldn\'t be kept: then delete it or add it to .gitignore');
}

console.log(JSON.stringify({ ok: missing.length === 0, stage, missing }, null, 1));
process.exit(missing.length ? 1 : 0);
