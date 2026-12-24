#!/usr/bin/env node
// Checks that a stage really finished, from the files it must leave behind (references/stages.md), so a step can't
// be skipped by accident: the chat runs this before closing a stage and does whatever it lists.
//   node done.mjs plan|architecture|spec|design|build|verify|release [--dir .] [--spec <spec.md>] [--version <x.y.z>]
//   (plan, architecture: --dir is the idea's folder or the product repo; spec: needs --spec)
//   (a build that stopped partway: the build runner, build.mjs next, knows where it carries on)
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { checkScope, isAppFile, openSerious, problems } from './handoffs.mjs';
import { fail, parseArgs, productDir, readServices } from './lib.mjs';

const args = parseArgs();
const [stage] = args._;
const dir = resolve(args.dir ?? '.');
if (!['plan', 'architecture', 'spec', 'design', 'build', 'verify', 'release'].includes(stage)) fail('Usage: done.mjs plan|architecture|spec|design|build|verify|release [--dir .] [--spec <spec.md>] [--version <x.y.z>]');
if (stage === 'spec' && typeof args.spec !== 'string') fail('Which spec? done.mjs spec --dir . --spec <spec.md>');
const inIdea = stage === 'plan' || stage === 'architecture'; // the idea's folder, before there's a repo
const knowledge = inIdea ? dir : productDir(dir);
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
  if (plan) missing.push(...problems.plan(plan));
}

if (stage === 'architecture') {
  const file = ['04-product', 'discovery/04-product', 'product/discovery/04-product'].map((f) => join(dir, f, 'architecture.md')).find((f) => existsSync(f));
  need(Boolean(file), 'how it\'s built was written (04-product/architecture.md)', 'architecture step 6');
  if (file) missing.push(...problems.architecture(read(file), { existingCode: existsSync(join(dir, '.git')) && file.includes('discovery') }));
}

if (stage === 'spec') {
  const spec = read(resolve(dir, args.spec));
  need(Boolean(spec), `the spec is there (${args.spec})`, 'spec step 3, or the right path');
  if (spec) missing.push(...problems.spec(spec, { threatModel: Boolean(read(join(dir, 'docs', 'threat-model.md')).trim()) }));
}

if (stage === 'design') {
  need(existsSync(join(artifacts, 'design', 'references.md')), "the founder's look and feel was asked (.artifacts/design/references.md)", 'design step 0, look and feel (references.md)');
  missing.push(...problems.design(read(join(dir, 'DESIGN.md'))));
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
  // An app that saves data in the browser has sample data (screens brief): the re-shoot shows a filled screen too.
  if (applied && !/checked:\s*no visual fixes/i.test(applied) && existsSync(join(artifacts, 'design', 'sample.json'))) {
    const filled = (f) => /-filled-\d+x\d+\.png$/i.test(f);
    const afterShots = walk(join(artifacts, 'design', 'after')).filter(filled);
    const critiqueShots = walk(artifacts).filter((f) => /\.artifacts[\\/]\d{4}-\d\d-\d\d[\\/]shots[\\/]/.test(f) && filled(f));
    const newest = Math.max(0, ...critiqueShots.map((f) => statSync(f).mtimeMs));
    need(afterShots.some((f) => statSync(f).mtimeMs > newest), 'the fixes were checked with sample data too (a "-filled" re-shoot in .artifacts/design/after/)', 'design brief B: the 390 px re-shoot again with --storage .artifacts/design/sample.json --out .artifacts/design/after');
  }
  need(walk(artifacts).some((f) => /[\\/]shots[\\/].+\.png$/i.test(f) && recent(f)), 'screenshots from this week (.artifacts/…/shots/)', 'shots.mjs, as brief C says');
}

// build --next: older cards asked this; the build runner now knows where a stopped build carries on.
if (stage === 'build' && args.next) {
  console.log(JSON.stringify({ step: 'runner', say: 'carry on with: node build.mjs next --dir . (it knows where the build stopped)' }, null, 1));
  process.exit(0);
}

if (stage === 'build') {
  need(existsSync(join(artifacts, 'build', 'context.md')), 'the context pack (.artifacts/build/context.md)', 'context-pack.mjs');
  const ledger = (() => { try { return JSON.parse(read(join(artifacts, 'build', 'run.json'))); } catch { return null; } })();
  const tickets = existsSync(join(artifacts, 'build', 'tickets')) ? readdirSync(join(artifacts, 'build', 'tickets')).filter((f) => f.endsWith('.md')) : [];
  // No packets is fine once the runner finished: then the core built the whole spec, and every story has its test.
  need(tickets.length > 0 || ledger?.phase === 'done', 'the skeleton wrote a packet per ticket (.artifacts/build/tickets/)', 'build brief: the skeleton');
  need(existsSync(join(artifacts, 'build', 'plan-review.md')), 'the engineering plan review was written (.artifacts/build/plan-review.md)', 'build brief: the skeleton (its plan review comes first)');
  // A small change written the short way (`path: short` in its spec) has no threat model, by design.
  const short = /^path:\s*short\b/m.test(read(join(dir, ledger?.spec || '.none')).split(/^---\s*$/m)[1] ?? '');
  need(short || existsSync(join(dir, 'docs', 'threat-model.md')), 'the threat model exists (docs/threat-model.md)', 'spec step: the threat model');
  const verifySkill = read(join(dir, '.claude', 'skills', 'verify-app', 'SKILL.md'));
  need(Boolean(verifySkill), "the product's verification skill exists (.claude/skills/verify-app/SKILL.md)", 'verify-skill.mjs --dir .');
  need(!verifySkill || !/^- \(to fill\)/m.test(verifySkill), 'the verification skill lists the key flows (no "(to fill)" left)', 'verify-skill.mjs --dir . --flows .artifacts/build/flows.md (the skeleton writes the flows)');
  // The proof is the runner's, not the agents' (pstack's rule: nothing is done on an agent's word): it re-ran every
  // ticket's tests, the full suites, the review and its re-reviews, and CI.
  need(ledger?.phase === 'done', `the build runner finished (.artifacts/build/run.json says done${ledger ? `; it says ${ledger.phase}` : ''})`, 'node build.mjs next --dir ., followed to "done"');
  need(!ledger || Object.values(ledger.suites ?? {}).every((v) => v.ok), 'the full suites passed when the runner last ran them', 'node build.mjs next --dir .');
  need(/^stage: building\b/m.test(read(join(knowledge, 'STATE.md'))), 'STATE.md says "stage: building"', 'state.mjs set stage=building');
}

if (stage === 'verify') {
  const summaries = walk(artifacts).filter((f) => /[\\/]verify[\\/]summary\.json$/.test(f) && recent(f));
  need(summaries.length > 0, 'the scripted checks ran this week (verify.mjs summary)', 'verify.mjs');
  const audits = [join(knowledge, 'audits'), join(dir, 'audits')].flatMap((a) => (existsSync(a) ? readdirSync(a).map((f) => join(a, f)) : []));
  need(audits.some((f) => /qa-\d{4}-\d\d-\d\d\.md$/.test(f) && recent(f)), 'a QA summary from this week (audits/qa-<date>.md)', 'verify brief: QA');
  need(audits.some((f) => /security-\d{4}-\d\d-\d\d\.md$/.test(f) && recent(f)), 'a security summary from this week (audits/security-<date>.md)', 'verify brief: security');
  // The attack scan applies to anything with an address to scan.
  const services = readServices(dir);
  // What Launch reads next: what the check covered, and how many serious problems are open.
  const security = audits.filter((f) => /security-\d{4}-\d\d-\d\d\.md$/.test(f)).sort().pop();
  need(!security || checkScope(read(security)), 'the security summary says what it covered ("scope: full" or "scope: changes")', 'add the line at its top');
  need(openSerious(read(join(knowledge, 'STATE.md'))) !== null, 'STATE.md says how many serious problems are open ("P1 <n>" in its Security line)', 'verify step 6: state.mjs set "security=<date>: P1 <n> · …"');
  if (services.commands?.url) {
    const last = summaries.sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs).map((f) => { try { return JSON.parse(read(f)); } catch { return {}; } }).find((j) => j.steps);
    const zap = last?.steps?.find((x) => x.name === 'zap');
    need(Boolean(zap?.ran), "the attack scan of the running app ran (zap in verify.mjs's summary)", 'start Docker and the app, then verify.mjs --only zap');
  }
}

// Before a version is tagged: its fresh check passed, and nobody changed the app since.
if (stage === 'release') {
  if (typeof args.version !== 'string') fail('Which version? done.mjs release --dir . --version <x.y.z>');
  const file = [join(knowledge, 'audits'), join(dir, 'audits')].map((a) => join(a, `release-${args.version.replace(/^v/, '')}.md`)).find((f) => existsSync(f));
  need(Boolean(file), `the fresh check of ${args.version} ran (audits/release-${args.version}.md)`, 'release step 2');
  if (file) {
    need(/\bPASS\b/.test(read(file)) && !/\bISSUES\b/.test(read(file)), 'the fresh check passed (PASS, with no ISSUES)', 'fix what it found, then release step 2 again');
    const run = (...a) => spawnSync('git', a, { cwd: dir, encoding: 'utf8' }).stdout.trim();
    const at = run('log', '-1', '--format=%H', '--', file);
    const after = at ? run('diff', '--name-only', at, 'HEAD').split(/\r?\n/).filter((f) => f && isAppFile(f)) : [];
    need(!after.length, `the app is still what the fresh check saw (changed after it: ${after.slice(0, 5).join(', ')})`, 'release step 2 again, on this commit');
  }
}

// Every stage ends saved: nothing changed or new outside .artifacts/ (raw output, gitignored).
const git = inIdea ? { status: 1 } : spawnSync('git', ['status', '--porcelain', '--untracked-files=all'], { cwd: dir, encoding: 'utf8' });
if (git.status === 0) {
  const loose = git.stdout.split(/\r?\n/).filter(Boolean).map((l) => l.slice(3).replace(/^"|"$/g, '')).filter((p) => !p.startsWith('.artifacts/'));
  need(loose.length === 0, `the stage's work is committed (${loose.length} file${loose.length === 1 ? '' : 's'} not saved: ${loose.slice(0, 5).join(', ')}${loose.length > 5 ? '…' : ''})`, 'commit those files (git add them by name), unless one shouldn\'t be kept: then delete it or add it to .gitignore');
}

console.log(JSON.stringify({ ok: missing.length === 0, stage, missing }, null, 1));
process.exit(missing.length ? 1 : 0);
