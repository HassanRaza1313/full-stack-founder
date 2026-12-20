#!/usr/bin/env node
// Finishes a Check or Prove in one call, so the chat doesn't spend a turn per chore.
//   --mark <slug> --status building|shipped|… [--next "<words>"]   Sets an idea's stage and next step, and nothing
//                          else in it (C13: edited by hand, its description was wiped).
//   --lint <verdict.md>    Checks the verdict against references/verdict.md: length, the four parts, no shorthand,
//                          and the writing standard (voice.mjs).
//   --record <slug> --stage check|prove --light green|yellow|red [--score 7/10] [--next "<words>"] [--tokens 600k]
//                          Labels the idea, updates its metadata and card, logs runs.md, refreshes the index, commits
//                          only the idea's folder and pushes.
import { appendFileSync, existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fail, loadConfig, notesFolder, parseArgs, run, workspaceDir } from './lib.mjs';

const args = parseArgs();
import { check } from './voice.mjs';

const here = dirname(fileURLToPath(import.meta.url));

function lint(text) {
  const problems = [];
  const body = text.replace(/^---[\s\S]*?^---\s*$/m, '').split('<details>')[0];
  const fm = text.match(/^---([\s\S]*?)^---/m)?.[1] ?? '';
  const words = body.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[#*_`>|-]/g, ' ').split(/\s+/).filter(Boolean).length;
  if (words > 300) problems.push(`${words} words above the details; keep it under 300`);
  if (!/^light:\s*(green|yellow|red)\b/m.test(fm)) problems.push('light: must be green, yellow or red');
  if (!/^call:\s*\S/m.test(fm)) problems.push('call: is missing');
  for (const part of ['**The call:**', "**What's promising**", "**What's risky**", '**Next:**']) if (!body.includes(part)) problems.push(`missing ${part}`);
  const shorthand = body.match(/\b[A-Z]{1,3}§\d+|\[assumption\]|\bWTP\b|\bTAM\b|\bSAM\b|\bv\d\b|\b[OE]\d\b/g);
  if (shorthand) problems.push(`shorthand to replace with plain words or a link: ${[...new Set(shorthand)].join(', ')}`);
  // The writing standard (journey.md "How to write"): short sentences, simple words, nothing figurative.
  for (const v of check(body.replace(/^#.*$/gm, ''), 'verdict')) problems.push(`${v.problem}: "${v.sentence.slice(0, 90)}"`);
  return { words, problems };
}

// The idea folder's front page: what to read, in plain words, only for files that exist. GitHub shows it when the
// folder is opened, so the founder never has to know startup-design's folder names.
function startHere(folder, slug) {
  const name = readFileSync(join(folder, 'verdict.md'), 'utf8').match(/^# (.+?)(?: · |$)/m)?.[1] ?? slug;
  const has = (p) => existsSync(join(folder, p));
  const newest = (dir, re) => { try { return readdirSync(join(folder, dir)).filter((f) => re.test(f)).sort().pop(); } catch { return undefined; } };
  const board = newest('decisions', /board/);
  const call = newest('decisions', /your-call/);
  const rows = [
    ['verdict.md', '**Where it stands**: the verdict, in one screen'],
    ['00-intake/brief.md', '**Your idea, as it stands**: in your words'],
    ['00-intake/plan-vs-code.md', '**Your plan and your code**: what matches and what doesn\'t'],
    ['01-discovery/case-for.md', '**What\'s promising**'],
    ['01-discovery/case-against.md', '**What\'s risky**'],
    ['01-discovery/version-2.md', '**A stronger version**: what changes, and why'],
    ['00-intake/brainstorm.md', '**Other directions**'],
    ['01-discovery/research-synthesis.md', '**The research**: market, rules, competitors, customers'],
    ['02-strategy', '**Who it\'s for and how it wins**'],
    ['04-product', '**The first version**: what\'s in and out'],
    ['05-financial', '**The money**: pricing, costs, break-even'],
    ['06-validation', '**Next tests**: the cheapest experiments, and the interview script'],
    [board && `decisions/${board}`, '**The board\'s vote**'],
    [call && `decisions/${call}`, '**Your call**: built anyway, and what was skipped'],
  ].filter(([p]) => p && has(p));
  // Each label is "**Title**: more"; the title becomes the link.
  const list = rows.map(([p, label]) => { const [, title, more] = label.match(/^\*\*(.+?)\*\*(.*)$/); return `- **[${title}](${p})**${more}`; });
  return `# ${name}\n\nStart with the first one. Everything else is the evidence behind it.\n\n${list.join('\n')}\n\nThe idea's card in your catalog on GitHub shows the same stage and the next step. Generated; don't edit.\n`;
}

if (args.lint) {
  const r = lint(readFileSync(args.lint, 'utf8'));
  console.log(JSON.stringify(r, null, 2));
  process.exit(r.problems.length ? 1 : 0);
}

// --start <slug> --stage prove: label the idea as being proved, in one call (always with --repo).
if (args.start) {
  const ws = workspaceDir();
  const repo = loadConfig(ws).studioRepo;
  const gh = (a) => run('gh', a, { capture: true }).out;
  const issue = JSON.parse(gh(['issue', 'list', '-R', repo, '--label', 'type:idea', '--state', 'all', '--limit', '200', '--json', 'number,labels,body']) || '[]')
    .find((i) => new RegExp(`^slug:\\s*${args.start}\\s*$`, 'm').test(i.body ?? ''));
  if (!issue) fail(`No catalog idea with slug "${args.start}".`);
  const old = issue.labels.map((l) => l.name).filter((n) => n.startsWith('status:') && n !== 'status:researching');
  gh(['issue', 'edit', String(issue.number), '-R', repo, '--add-label', 'status:researching', ...old.flatMap((n) => ['--remove-label', n])]);
  run('node', [join(here, 'card.mjs'), args.start], { capture: true, allowFail: true });
  console.log(JSON.stringify({ issue: issue.number, status: 'researching' }));
}

// Sets keys in an idea's studio block, adding each one that's missing; everything else in the text stays.
const withMeta = (text, set) => Object.entries(set).filter(([, v]) => v).reduce((body, [k, v]) => {
  const line = `${k}: ${v}`;
  const has = new RegExp(`^${k}:.*$`, 'm');
  return has.test(body) ? body.replace(has, () => line) : body.replace(/<!-- studio\r?\n/, (m) => `${m}${line}\n`);
}, text);

if (args.mark) {
  if (!/^[a-z]+$/.test(args.status ?? '')) fail('Usage: --mark <slug> --status building|shipped [--next "..."]');
  const repo = loadConfig(workspaceDir()).studioRepo;
  const gh = (a) => run('gh', a, { capture: true }).out;
  const issue = JSON.parse(gh(['issue', 'list', '-R', repo, '--label', 'type:idea', '--state', 'all', '--limit', '200', '--json', 'number,labels,body']) || '[]')
    .find((i) => new RegExp(`^slug:\\s*${args.mark}\\s*$`, 'm').test(i.body ?? ''));
  if (!issue) fail(`No catalog idea with slug "${args.mark}".`);
  const file = join(tmpdir(), `mark-${args.mark}-${process.pid}.md`);
  writeFileSync(file, withMeta(issue.body, { next: args.next, updated: new Date().toISOString().slice(0, 10) }));
  const label = `status:${args.status}`;
  const old = issue.labels.map((l) => l.name).filter((n) => n.startsWith('status:') && n !== label);
  gh(['issue', 'edit', String(issue.number), '-R', repo, '--body-file', file, '--add-label', label, ...old.flatMap((n) => ['--remove-label', n])]);
  run('node', [join(here, 'card.mjs'), args.mark], { capture: true, allowFail: true });
  console.log(JSON.stringify({ issue: issue.number, status: args.status }));
}

if (args.record) {
  const slug = args.record;
  const stage = args.stage;
  if (!['check', 'prove'].includes(stage) || !['green', 'yellow', 'red'].includes(args.light)) fail('Usage: --record <slug> --stage check|prove --light green|yellow|red [--score 7/10] [--next "..."] [--tokens 600k]');
  const ws = workspaceDir();
  const repo = loadConfig(ws).studioRepo;
  const gh = (a) => run('gh', a, { capture: true }).out;
  const issues = JSON.parse(gh(['issue', 'list', '-R', repo, '--label', 'type:idea', '--state', 'all', '--limit', '200', '--json', 'number,labels,body']) || '[]');
  const issue = issues.find((i) => new RegExp(`^slug:\\s*${slug}\\s*$`, 'm').test(i.body ?? ''));
  if (!issue) fail(`No catalog idea with slug "${slug}".`);
  // An idea set up as a product before its check keeps its notes in the product's knowledge folder (C18).
  const notes = notesFolder(ws, loadConfig(ws), slug, issue.body);
  const folder = notes.folder;
  const verdict = join(folder, 'verdict.md');
  if (!existsSync(verdict)) fail(`No verdict at ${notes.rel}/verdict.md yet.`);

  // Metadata: set each key in the studio block, adding it if missing.
  const today = new Date().toISOString().slice(0, 10);
  const body = withMeta(issue.body, { light: args.light, score: args.score, next: args.next, updated: today });
  const tmp = join(tmpdir(), `stage-${slug}-${process.pid}.md`);
  writeFileSync(tmp, body);
  const status = stage === 'check' ? 'exploring' : 'researching';
  const old = issue.labels.map((l) => l.name).filter((n) => n.startsWith('status:') && n !== `status:${status}`);
  gh(['issue', 'edit', String(issue.number), '-R', repo, '--body-file', tmp, '--add-label', `status:${status}`, ...old.flatMap((n) => ['--remove-label', n])]);

  run('node', [join(here, 'card.mjs'), slug], { capture: true });
  const runs = join(folder, 'runs.md');
  appendFileSync(runs, `${existsSync(runs) && !readFileSync(runs, 'utf8').endsWith('\n') ? '\n' : ''}${today} · ${stage} · done · ${args.light}${args.score ? ` ${args.score}` : ''}${args.tokens ? ` · ${args.tokens} tokens` : ''}\n`);
  run('node', [join(here, 'index.mjs'), folder], { capture: true, allowFail: true });
  writeFileSync(join(folder, 'README.md'), startHere(folder, slug));
  const gitDir = notes.git;
  // Commit only this idea's notes (other work may be in progress): its folder in the workspace; in a product's own
  // folder, what a check or prove writes, never STATE.md, a spec or settings someone is editing. With a fallback identity for a computer that has none.
  const paths = notes.rel.startsWith('ideas/') ? [notes.rel] : readdirSync(folder).filter((f) => /^(discovery|intake|00-intake|\d\d-[\w-]+|verdict\.md|runs\.md|README\.md|INDEX\.md)$/.test(f)).map((f) => `${notes.rel}/${f}`);
  // An empty folder isn't anything to git: naming it would stop the commit.
  const files = run('git', ['-C', gitDir, 'ls-files', '-c', '-o', '--exclude-standard', '--', ...paths], { capture: true, allowFail: true }).out.split(/\r?\n/).filter(Boolean);
  paths.splice(0, paths.length, ...paths.filter((p) => files.some((f) => f === p || f.startsWith(`${p}/`))));
  if (!paths.length) paths.push(`${notes.rel}/runs.md`);
  run('git', ['-C', gitDir, 'add', '--', ...paths], { capture: true });
  const cfg = (k) => run('git', ['-C', gitDir, 'config', k], { capture: true, allowFail: true }).out;
  const login = cfg('user.name') ? '' : run('gh', ['api', 'user', '--jq', '.login'], { capture: true, allowFail: true }).out || 'founder';
  const who = [...(cfg('user.name') ? [] : ['-c', `user.name=${login}`]), ...(cfg('user.email') ? [] : ['-c', `user.email=${login}@users.noreply.github.com`])];
  const committed = run('git', ['-C', gitDir, ...who, 'commit', '-q', '-m', `${stage}(${slug}): ${args.light}${args.score ? ` ${args.score}` : ''}`, '--', ...paths], { capture: true, allowFail: true });
  const pushed = committed.code === 0 && notes.link ? run('git', ['-C', gitDir, 'push', '-q'], { capture: true, allowFail: true }) : { code: 1 };
  console.log(JSON.stringify({ issue: issue.number, status, card: true, committed: committed.code === 0, pushed: pushed.code === 0, ...(committed.code ? { commitError: committed.err || committed.out } : {}) }));
}

if (!args.lint && !args.record && !args.start && !args.mark) console.log('Usage: node stage.mjs --lint <verdict.md> | --record <slug> --stage check|prove --light <l> [--score] [--next] [--tokens]');
