#!/usr/bin/env node
// The build loop, run by code rather than by the chat's memory: the chat calls `next`, starts the agents it lists,
// and calls `next` again. Each call first checks the last step by re-running its proof itself (the tests, lint, types,
// the full suites, CI), records the result in .artifacts/build/run.json (only this script writes it), then says what
// comes next. Nothing counts as done on an agent's word.
//   node build.mjs next [--dir .] [--spec <spec.md>] [--no-push]   → { step, run: [{agent, brief, task}], parallel, say }
//   node build.mjs run  [--dir .] [--spec <spec.md>] [--no-push]   → the same loop headless: starts each agent itself with
//                                                                    claude -p on its own model, at once when it can, and
//                                                                    logs each one's cost and time to agents.jsonl
//   node build.mjs prove <packet> [--dir .] [--since <commit>]      → the runner's check of one ticket, for its agent to run
//   node build.mjs status [--dir .]                                → the ledger
//   node build.mjs check-skeleton [--dir .]                        → the runner's skeleton check, for the architect to run
//                                                                    before it finishes (same checks, nothing recorded)
//   node build.mjs first-run [--dir .]                             → { first, say }: the notice before a product's first build
// Packets (.artifacts/build/tickets/<n>.md) start with lines the runner reads:
//   agent: builder|architect · files: a, b · tests: <unit test files, or none> · e2e: <browser spec files, or none>
//   stories: 1, 4 (the spec's user stories it proves) · serial: yes (shares a database or other state: never at once)
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { storiesOf } from './handoffs.mjs';
import { headless } from './headless.mjs';
import { kebab, fail, isDesignTokens, parseArgs, refreshPath, plainStory, productDir, readServices, tail, tryItLine } from './lib.mjs';
import { testPort } from './ports.mjs';
import * as usage from './usage.mjs';

const args = parseArgs();
const [cmd] = args._;
const dir = resolve(args.dir ?? '.');
const plugin = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const briefs = join(plugin, 'skills', 'build', 'briefs');
// The build's files (.artifacts/build, git-ignored) live in the main checkout, also when run from a ticket's own copy.
const mainDir = (() => {
  const common = spawnSync('git rev-parse --path-format=absolute --git-common-dir', { cwd: dir, shell: true, encoding: 'utf8' }).stdout?.trim();
  return common && basename(common) === '.git' ? dirname(common) : dir;
})();
const b = join(mainDir, '.artifacts', 'build');
const ledgerFile = join(b, 'run.json');
const ROUNDS = 2; // builder tries per ticket before the architect takes it; fix rounds after the review; CI fix rounds
const BASE_PORT = testPort(dir);
const SPLIT_LINES = Number(process.env.FOUNDER_SPLIT_LINES || 1500);
const GROUP_MAX = Number(process.env.FOUNDER_GROUP_MAX ?? 3); // decided tickets in one folder share one builder (0 or 1: never) // past this many changed lines, the review is split by ticket

const read = (p) => { try { return readFileSync(p, 'utf8').replace(/^﻿/, ''); } catch { return ''; } };
const save = (l) => { mkdirSync(b, { recursive: true }); writeFileSync(ledgerFile, `${JSON.stringify(l, null, 1)}\n`); };
const now = () => new Date().toISOString();
const sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
// Windows refuses to move what another program has open (a report in an editor, a virus scanner): try for 3 seconds, then say so.
function move(from, to) {
  for (let i = 0; ; i++) {
    try { return renameSync(from, to); } catch (e) {
      if (!['EPERM', 'EBUSY', 'EACCES'].includes(e.code)) throw e;
      if (i >= 30) fail(`Couldn't move ${from} aside: another program has something in it open (an editor, a terminal, a file window). Close it, then run this again.`);
      sleep(100);
    }
  }
}
/** A shell line in a folder: exit code and output. */
const sh = (line, cwd = dir, env = {}) => {
  const r = spawnSync(line, { cwd, shell: true, encoding: 'utf8', env: { ...process.env, NEXT_TELEMETRY_DISABLED: '1', CI: '1', ...env }, timeout: 25 * 60_000, maxBuffer: 64 * 1024 * 1024 });
  return { code: r.status ?? 1, out: `${r.stdout ?? ''}\n${r.stderr ?? ''}`, stdout: r.stdout ?? '' };
};
/** The same, without blocking: for suites and agents that run at once. */
const shAsync = (line, cwd = dir, env = {}, input = '') => new Promise((done) => {
  const ch = spawn(line, { cwd, shell: true, env: { ...process.env, NEXT_TELEMETRY_DISABLED: '1', CI: '1', ...env } });
  let out = ''; let stdout = '';
  ch.stdout.on('data', (d) => { out += d; stdout += d; });
  ch.stderr.on('data', (d) => { out += d; });
  ch.on('error', (e) => { out += String(e); });
  ch.on('close', (code) => done({ code: code ?? 1, out, stdout }));
  ch.stdin.end(input);
});
const git = (a, cwd = dir) => sh(`git ${a}`, cwd).stdout.trim(); // output only: an error's text is never a value
const list = (v) => String(v ?? '').split(',').map((s) => s.trim()).filter((s) => s && s !== 'none');
const quote = (f) => `"${f}"`;
const lines = (s) => String(s).split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

// --- The product's commands (services.json) -------------------------------------------------------------------------
const services = readServices(dir);
const c = services.commands ?? {};
// {files}: repo paths; {names}: file names only (Playwright matches a spec by name).
const withFiles = (line, files) => line.replace('{files}', files.map(quote).join(' ')).replace('{names}', files.map((f) => quote(basename(f))).join(' '));

// --- Packets -------------------------------------------------------------------------------------------------------
function packets() {
  const t = join(b, 'tickets');
  if (!existsSync(t)) return [];
  return readdirSync(t).filter((f) => f.endsWith('.md')).sort().map((f) => {
    const text = read(join(t, f));
    const field = (k) => text.match(new RegExp(`^${k}:\\s*(.+)$`, 'mi'))?.[1]?.trim() ?? '';
    return { id: f.replace(/\.md$/, ''), file: `.artifacts/build/tickets/${f}`, agent: field('agent') || 'builder', files: list(field('files')),
      tests: list(field('tests')), e2e: list(field('e2e')), stories: list(field('stories')).map((s) => s.replace(/^S/i, '')),
      serial: /^y/i.test(field('serial')), headed: /^agent:/mi.test(text) && /^tests:/mi.test(text) };
  });
}

// --- The spec's user stories, and the tests that name them ([S3] in a test's title) ---------------------------------
const stories = (spec) => storiesOf(read(resolve(dir, spec || '.none'))).map((s) => s.n);
/** The spec's user stories as the founder wrote them, without the markdown: "Plan the week. People pick 7 dinners." */
const storyLines = (spec) => storiesOf(read(resolve(dir, spec || '.none'))).map((s) => plainStory(s.text));
/** Why a change can't simply be undone, in the founder's words (the files go in the report's detail). */
function plainDoors(files) {
  const why = [];
  if (files.some((f) => /(^|\/)migrations?\/|\.sql$/i.test(f))) why.push('changes how saved data is stored');
  if (files.some((f) => /payment|billing|stripe/i.test(f))) why.push('touches payments');
  if (files.some((f) => /webhook/i.test(f))) why.push('changes what outside services tell your app');
  if (files.some((f) => /delete|purge/i.test(f))) why.push('deletes data');
  return why;
}
function testedStories() {
  const seen = new Set();
  for (const f of lines(git('ls-files "*.test.*" "*.spec.*"'))) for (const m of read(join(dir, f)).matchAll(/\[S(\d+)\]/g)) seen.add(m[1]);
  return seen;
}

// --- Test output ----------------------------------------------------------------------------------------------------
const counts = (raw) => {
  const out = raw.replace(/\x1b\[[0-9;]*m/g, '');
  // Vitest, once per package in a monorepo: add them up.
  const vs = [...out.matchAll(/\bTests\s+(?:\d+ failed \| )?(\d+) passed(?: \| \d+ \w+)* \((\d+)\)/g)];
  if (vs.length) return `${vs.reduce((n, m) => n + Number(m[1]), 0)}/${vs.reduce((n, m) => n + Number(m[2]), 0)}`;
  const tap = out.match(/^# pass (\d+)[\s\S]*?^# fail (\d+)/m); // node --test
  if (tap) return `${tap[1]}/${Number(tap[1]) + Number(tap[2])}`;
  const p = out.match(/(\d+) passed/); const f = out.match(/(\d+) failed/);
  return p || f ? `${p?.[1] ?? 0}/${Number(p?.[1] ?? 0) + Number(f?.[1] ?? 0)}` : '';
};
const noTests = (out) => /No test files found|No tests found|no tests to run/i.test(out);

/** A packet's own proof, run in its folder: its unit tests, its browser specs, lint on what changed, types. */
function proveTicket(p, cwd, since, port) {
  const problems = [];
  if (p.tests.length) {
    if (!c.testFiles) problems.push('services.json has no commands.testFiles (a test command with {files})');
    else { const r = sh(withFiles(c.testFiles, p.tests), cwd); if (r.code !== 0 || noTests(r.out)) problems.push(`unit tests ${p.tests.join(', ')}:\n${tail(r.out)}`); }
  }
  if (p.e2e.length) {
    const missing = p.e2e.filter((f) => !existsSync(join(cwd, f)));
    if (missing.length) problems.push(`browser specs not written: ${missing.join(', ')}`);
    else if (c.e2eFiles) { const r = sh(withFiles(c.e2eFiles, p.e2e), cwd, { PW_PORT: String(port) }); if (r.code !== 0 || noTests(r.out)) problems.push(`browser tests ${p.e2e.join(', ')}:\n${tail(r.out)}`); }
  }
  const changed = lines(git(`diff --name-only ${since} HEAD`, cwd)).filter((f) => /\.(tsx?|jsx?|mjs|cjs|css|json)$/.test(f) && existsSync(join(cwd, f)));
  const lint = c.checkFiles ?? c.check;
  if (changed.length && lint) { const r = sh(lint.includes('{files}') ? withFiles(lint, changed) : lint, cwd); if (r.code !== 0) problems.push(`lint:\n${tail(r.out, 15)}`); }
  if (c.typecheck) { const r = sh(c.typecheck, cwd); if (r.code !== 0) problems.push(`types:\n${tail(r.out, 15)}`); }
  return problems;
}
/** The skeleton's test files that changed since the skeleton: only the architect may change a test. */
const touchedTests = (L, cwd) => {
  const guarded = packets().flatMap((p) => p.tests);
  return guarded.length ? lines(git(`diff --name-only ${L.skeleton} HEAD -- ${guarded.map(quote).join(' ')}`, cwd)) : [];
};

/** The full suites, once, from the product's own commands: lint, types and unit tests at once, then the browser tests
 *  and the build one after the other (they share the app's build folder). */
// The app didn't start in time for the browser tests (a cold or busy computer): the machine, not the code.
const SLOW_START = /Timed out waiting \d+ms from config\.webServer/i;
async function fullSuites() {
  const out = {};
  const one = async (k) => {
    let r = await shAsync(c[k], dir, { PW_PORT: String(BASE_PORT) });
    if (r.code !== 0 && SLOW_START.test(r.out)) r = await shAsync(c[k], dir, { PW_PORT: String(BASE_PORT) }); // warm now
    out[k] = { ok: r.code === 0, tests: counts(r.out), tail: r.code === 0 ? '' : tail(r.out, 20), ...(r.code !== 0 && SLOW_START.test(r.out) && { slowStart: true }) };
  };
  await Promise.all(['check', 'typecheck', 'test'].filter((k) => c[k]).map(one));
  for (const k of ['e2e', 'build']) if (c[k]) await one(k);
  return Object.fromEntries(['check', 'typecheck', 'test', 'e2e', 'build'].filter((k) => out[k]).map((k) => [k, out[k]]));
}

/** Paths where a wrong call is expensive: a diff touching one gets a second, adversarial review, and Opus re-reviews it. */
const RISKY = /auth|login|session|password|payment|billing|checkout|stripe|webhook|migration|polic|rls|delete|secret|token|crypto|permission|admin/i;
const risky = (since) => lines(git(`diff --name-only ${since} HEAD`)).filter((f) => RISKY.test(f) && !isDesignTokens(f) && !f.startsWith('.artifacts/'));
/** One-way doors (Pocock): a change that alters saved data, talks to a payment provider or deletes things can't simply be
 *  reverted after it ships. Everything else is a two-way door: merged, and undone with one click if it's wrong. */
const ONE_WAY = /(^|\/)migrations?\/|\.sql$|payment|billing|stripe|webhook|delete|purge/i;
// A screen or style named for deleting (confirm-delete-dialog.tsx) only shows the question: the deleting is in code (C14).
const SCREEN = /\.(tsx|jsx|vue|svelte|css|scss)$/;
const oneWay = (files) => files.filter((f) => ONE_WAY.test(f) && !f.startsWith('.artifacts/') && !/\.(test|spec)\.[cm]?[jt]sx?$/.test(f)
  && !(SCREEN.test(f) && !/payment|billing|stripe|webhook|migration/i.test(f)));
/** A finding's own failing test (`test: <file>` on its line), written by the reviewer so the fix is routine. */
const findingTest = (w) => w.match(/\btest:\s*([^\s)]+)/)?.[1] ?? '';
/** Who fixes a finding: a finding the reviewer proved with a failing test goes to Sonnet, unless it's on a risky path
 *  (login, payments, deletion, migrations, secrets: never a cheaper model); otherwise the agent the review names. */
const fixerFor = (w) => {
  const t = findingTest(w);
  if (t && existsSync(join(dir, t)) && !RISKY.test(w)) return 'builder';
  return /agent:\s*architect/i.test(w) ? 'architect' : 'builder';
};

/** What the reviewer reads instead of exploring: the suites' results and the diff, without lockfiles, snapshots, images,
 *  build output or the runner's own files. */
function reviewInput(L) {
  const skip = ['pnpm-lock.yaml', 'package-lock.json', 'yarn.lock', '**/*.snap', '**/*.svg', '**/*.png', '.artifacts/**', '**/dist/**']
    .map((g) => quote(`:(exclude,glob)${g}`)).join(' ');
  const fence = '```';
  const suites = Object.entries(L.suites ?? {}).map(([k, v]) => `- ${k}: ${v.ok ? 'pass' : 'FAIL'}${v.tests ? ` ${v.tests}` : ''}${v.tail ? `\n${fence}\n${v.tail}\n${fence}` : ''}`);
  const m = L.mutation ?? {};
  const mutation = m.mutants
    ? [`${m.killed} of ${m.mutants} small deliberate bugs in the changed code made a test fail. Each one no test noticed (below) is a weak test if it breaks a rule the spec or packets decide: a [P2] "weak-tests" finding naming the test to add. One that changes nothing that matters (an equivalent change) is not a finding.`,
      ...m.survivors.map((s) => `- ${s.file}:${s.line} \`${s.from}\` → \`${s.to}\`: \`${s.code}\``)]
    : [`Not run: ${m.skipped || 'no unit test command'}.`];
  // Comments in the added code (Potato, Pocock: a comment beside a workaround is often a fig leaf for not fixing it).
  const added = git(`diff -U0 ${L.base} HEAD -- . ${skip}`).split(/\r?\n/).filter((l) => l.startsWith('+') && !l.startsWith('+++') && l.slice(1).trim());
  const commented = added.filter((l) => /^\+\s*(\/\/|\/\*|\*(?!\*?\/)|\{\/\*)/.test(l)).length;
  const ratio = added.length ? Math.round((commented / added.length) * 100) : 0;
  const comments = added.length >= 50 && ratio > 10
    ? [`${ratio}% of the added lines are comments (over 10%). For each comment that explains a workaround or a limitation: a [P2] "comments" finding to make it the fix, an ADR (a decision) or a test's name (an edge case). Keep \`shortcut:\` comments and those that say why in one line.`]
    : [`${ratio}% of the added lines are comments: fine.`];
  const body = [
    '# Review input (written by the runner)', '', '## Suites (already run: don\'t run them again)', ...suites, '',
    '## Comments', ...comments, '',
    '## Mutation sample (already run)', ...mutation, '',
    '## What changed', fence, git(`diff --stat ${L.base} HEAD -- . ${skip}`), fence, '',
    `## The diff since ${L.base.slice(0, 7)}`, `${fence}diff`, git(`diff -U3 ${L.base} HEAD -- . ${skip}`), fence, '',
  ];
  writeFileSync(join(b, 'review-input.md'), body.join('\n'));
}
/** [P1]/[P2] lines still open in the newest review file (a [deferred: why] mark leaves one for an issue). */
// A re-review reports the last review's findings too: one it marks fixed ("[P2] x: fixed") is closed, not open.
const markedFixed = (l) => /\[P[123]\][^\n]{0,160}?:\s*(fixed|resolved)\b/i.test(l);
function openFindings() {
  const files = existsSync(b) ? readdirSync(b).filter((f) => /^review(-\d+)?\.md$/.test(f)) : [];
  const newest = files.sort((x, y) => Number(x.match(/\d+/)?.[0] ?? 1) - Number(y.match(/\d+/)?.[0] ?? 1)).pop();
  // The first round may have more reviewers: the attack review's and each slice's findings count with the first review's.
  const parts = newest === 'review.md' ? readdirSync(b).filter((f) => /^review-(attack|part-\d+)\.md$/.test(f)) : [];
  const text = [newest ?? '.none', ...parts].map((f) => read(join(b, f))).join('\n');
  const open = text.split(/\r?\n/).filter((l) => /\[P[12]\]/.test(l) && !/\[deferred:/i.test(l) && !markedFixed(l));
  return { file: newest, lines: open, p1: open.filter((l) => /\[P1\]/.test(l)).length };
}

// --- Copies of the repo for tickets that run at once ------------------------------------------------------------------
const wtRoot = join(dirname(dir), `.${basename(dir)}-tickets`);
/** A ticket's own copy: git adds it at once, then its installs run side by side with the other copies'. */
async function worktree(L, p, n, kept) {
  const w = kept ?? { folder: join(wtRoot, p.id), branch: `${L.branch}--${p.id}`, port: BASE_PORT + n + 1 };
  // Anything at that path but this ticket's own kept copy is left from an earlier build (a copy on its branch, or a
  // folder Windows kept after git let it go): clear it first.
  if (existsSync(w.folder) && (!kept || !isWorktree(w.folder))) { sh(`git worktree remove --force ${quote(w.folder)}`); rmTree(w.folder); sh('git worktree prune'); }
  if (!existsSync(w.folder)) {
    sh(`git worktree add -q -B ${quote(w.branch)} ${quote(w.folder)} HEAD`);
    if (!isWorktree(w.folder)) fail(`Couldn't make a copy of the repo at ${w.folder}: remove that folder and run again.`);
    if (c.install) await shAsync(`${c.install} --prefer-offline`, w.folder);
  }
  return w;
}
// Real paths: git names a copy through /private/var on macOS, and Windows may hand out short (8.3) names.
const slash = (f) => { let p = resolve(f); try { p = realpathSync.native(p); } catch { /* not there */ } return p.replace(/\\/g, '/').toLowerCase(); };
const isWorktree = (folder) => existsSync(join(folder, '.git'))
  && lines(git('worktree list --porcelain')).some((l) => l.startsWith('worktree ') && slash(l.slice(9)) === slash(folder));
const rmTree = (folder) => { try { rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 }); } catch { /* reported when it's next needed */ } };
const dropWorktree = (w) => {
  sh(`git worktree remove --force ${quote(w.folder)}`);
  if (existsSync(w.folder)) rmTree(w.folder); // installed packages can outlive git's remove on Windows
  sh('git worktree prune'); sh(`git branch -D ${quote(w.branch)}`);
};

/** The mutation sample, in its own copy at HEAD: installs there, mutates there, then the copy goes. */
async function mutateInCopy(L) {
  const w = { folder: join(wtRoot, 'mutation'), branch: `${L.branch}--mutation` };
  if (existsSync(w.folder)) dropWorktree(w);
  sh(`git worktree add -q -B ${quote(w.branch)} ${quote(w.folder)} HEAD`);
  if (!isWorktree(w.folder)) return { skipped: `couldn't make a copy of the repo at ${w.folder}` };
  try {
    if (c.install) await shAsync(`${c.install} --prefer-offline`, w.folder);
    const r = await shAsync(`"${process.execPath}" "${join(plugin, 'scripts', 'mutate.mjs')}" --dir . --since ${L.base} --services "${join(productDir(dir), 'services.json')}"`, w.folder);
    try { return JSON.parse(r.stdout); } catch { return { skipped: `the sample failed: ${tail(r.out, 3)}` }; }
  } finally { dropWorktree(w); }
}
/** Lines added and removed since a commit, leaving out lockfiles and the runner's own files. */
function changedLines(since) {
  const stat = git(`diff --shortstat ${since} HEAD -- . ${quote(':(exclude,glob)**/*lock*')} ${quote(':(exclude,glob).artifacts/**')}`);
  return [...stat.matchAll(/(\d+) (insertion|deletion)/g)].reduce((n, m) => n + Number(m[1]), 0);
}

// --- Replies ----------------------------------------------------------------------------------------------------------
const agentFor = (type, brief, task, cwd = dir) => ({ agent: type, brief: join(briefs, brief), task, cwd });
const reply = (o) => { console.log(JSON.stringify(o, null, 1)); process.exit(0); };
function needsYou(L, say, recommend) { L.phase = 'needs-you'; L.question = say; save(L); reply({ step: 'needs-you', say, recommend }); }

/** The skeleton's checks: what the runner checks after the architect, and what the architect runs before finishing. */
function skeletonProblems(L) {
    const ps = packets(); const problems = [];
    if (git('rev-parse HEAD') === L.base) problems.push('nothing committed on the build branch');
    // The key flows are journeys through screens: a build with no browser specs has none to write.
    const needed = ['context.md', 'plan-review.md', ...(ps.some((k) => k.e2e.length) ? ['flows.md'] : [])];
    for (const f of needed) if (!existsSync(join(b, f))) problems.push(`.artifacts/build/${f} missing`);
    // No packets is fine when the core is the whole spec: then every story must already have its passing, tagged test.
    const tested = testedStories();
    for (const k of ps.filter((k) => !k.headed)) problems.push(`${k.file} lacks its agent: and tests: lines`);
    // Red first: each packet's tests must fail now, inside the tests (a wrong path finds no tests: that's not red).
    for (const k of ps.filter((k) => k.tests.length)) {
      const missing = k.tests.filter((f) => !existsSync(join(dir, f)));
      if (missing.length) { problems.push(`${k.file}: test files missing: ${missing.join(', ')}`); continue; }
      if (!c.testFiles) { problems.push('services.json has no commands.testFiles (the unit test command with {files})'); break; }
      const r = sh(withFiles(c.testFiles, k.tests));
      if (noTests(r.out)) problems.push(`${k.file}: the test command found no tests at ${k.tests.join(', ')}`);
      else if (r.code === 0) problems.push(`${k.file}: its tests already pass before the ticket, so they prove nothing new`);
    }
    const owned = new Set([...ps.flatMap((k) => k.stories), ...tested]);
    const unowned = stories(L.spec).filter((s) => !owned.has(s));
    if (unowned.length && !/stories not built/i.test(read(join(b, 'plan-review.md'))))
      problems.push(`user stories no packet or test proves: ${unowned.join(', ')} (add them to a packet's stories: line, tag the core's test that proves one [S<n>], or list them under "Stories not built" in plan-review.md with why)`);
    return problems;
}

/** Checks what the chat was last told to run, by running its proof, and records it. */
async function checkPending(L) {
  const p = L.pending; if (!p) return;
  L.pending = null;
  const at = { step: p.step, started: p.at, checked: now() };
  if (p.step === 'skeleton') {
    const ps = packets(); const problems = skeletonProblems(L);
    at.ok = !problems.length; at.problems = problems;
    if (at.ok) { L.skeleton = git('rev-parse HEAD'); L.tickets = Object.fromEntries(ps.map((k) => [k.id, { status: 'open', tries: 0 }])); }
    else L.skeletonTries = (L.skeletonTries ?? 0) + 1;
  }
  if (p.step === 'tickets') {
    // A group's tickets are checked one by one, from the commit the group started at.
    for (const item of p.items.flatMap((it) => (it.ids ? it.ids.map((id) => ({ ...it, id })) : [it]))) {
      const k = packets().find((x) => x.id === item.id); const t = L.tickets[item.id];
      const cwd = item.w?.folder ?? dir;
      const problems = git('rev-parse HEAD', cwd) === item.from ? ['nothing committed'] : proveTicket(k, cwd, item.from, item.w?.port ?? BASE_PORT);
      const touched = item.agent === 'architect' ? [] : touchedTests(L, cwd);
      if (touched.length) problems.push(`changed tests the skeleton wrote (only the architect may): ${touched.join(', ')}`);
      if (!problems.length && item.w) {
        const m = sh(`git merge --no-ff --no-edit ${quote(item.w.branch)}`);
        if (m.code === 0) dropWorktree(item.w);
        else { sh('git merge --abort'); problems.push(`your branch ${item.w.branch} conflicts with the build branch: in your folder, merge ${L.branch} into it, resolve, re-run your tests, commit.\n${tail(m.out, 8)}`); }
      }
      t.tries += 1; t.last = { agent: item.agent, ok: !problems.length, at: now() };
      // A builder that found the ticket itself wrong hands it straight to the architect: another builder try can't fix it.
      const handBack = join(b, `needs-architect-${item.id}.md`);
      const said = read(handBack).trim();
      if (said) move(handBack, `${handBack}.${t.tries}`);
      const why = problems.length ? said : ''; // work that passed is green, whatever the note says
      if (why) problems.push(`The builder stopped: "needs architect". ${why}`);
      if (problems.length) Object.assign(t, { status: 'open', feedback: problems.join('\n\n').slice(0, 3000), escalate: t.tries >= ROUNDS || Boolean(why), w: item.w });
      else Object.assign(t, { status: 'green', feedback: '', w: null, commit: git('rev-parse HEAD') });
      at[item.id] = t.status;
    }
  }
  if (p.step === 'fixes') {
    L.fixRounds = (L.fixRounds ?? 0) + 1; L.fixesEmpty = git('rev-parse HEAD') === L.fixFrom;
    // A fixer may not change the failing test the reviewer wrote for its finding: that's the proof the fix must meet.
    const guarded = (L.findingTests ?? []).filter((t) => existsSync(join(dir, t)));
    // (Only a builder is held to it: the architect may correct a test, and puts back one a builder changed.)
    L.testEdits = guarded.length && (L.fixers ?? []).includes('builder')
      ? lines(git(`diff --name-only ${L.reviewTestsAt} HEAD -- ${guarded.map(quote).join(' ')}`)) : [];
    L.suites = await fullSuites(); at.suites = L.suites;
  }
  if (p.step === 'review') {
    // A review counts only if its file was written since it was asked for: a reviewer stopped by a usage limit wrote
    // nothing, and a resumed build skipped the review (C8). Not written: it's asked again.
    const file = join(b, L.lastStep === 're-review' ? `review-${(L.fixRounds ?? 0) + 1}.md` : 'review.md');
    at.ok = existsSync(file) && statSync(file).mtimeMs >= Date.parse(p.at) - 2000;
    if (at.ok) L.reviews = (L.reviews ?? 0) + 1;
    else { at.problems = [`${basename(file)} wasn't written`]; if (L.lastStep === 're-review') L.lastStep = 'fixes'; }
  }
  if (p.step === 'ci-fix') L.ciRounds = (L.ciRounds ?? 0) + 1;
  (L.log ??= []).push(at);
  save(L);
}

// --- prove: the runner's own check of one ticket, so the agent's inner loop and the runner's verdict are the same thing ---
if (cmd === 'prove') {
  const p = packets().find((x) => x.id === args._[1] || x.file.endsWith(`/${args._[1]}`));
  if (!p) fail(`No packet ${args._[1]} in ${join(b, 'tickets')}.`);
  const ledger = (() => { try { return JSON.parse(read(ledgerFile)); } catch { return {}; } })();
  const since = args.since ?? ledger.skeleton ?? 'HEAD~1';
  const problems = proveTicket(p, dir, since, Number(process.env.PW_PORT || BASE_PORT));
  if (ledger.skeleton && p.agent !== 'architect') {
    const touched = touchedTests(ledger, dir);
    if (touched.length) problems.push(`changed tests the skeleton wrote (only the architect may): ${touched.join(', ')}`);
  }
  // The runner checks commits, so work left uncommitted isn't done yet (T1: a PASS whose last fix was never committed).
  const loose = git('status --porcelain', dir);
  if (loose) problems.push(`uncommitted changes: commit them (or undo what isn't meant to stay), then run this check again:\n${loose}`);
  console.log(problems.length ? `NOT YET\n\n${problems.join('\n\n')}` : 'PASS: tests, browser specs, lint and types');
  process.exit(problems.length ? 1 : 0);
}

// --- run: the loop without a chat in it. Each `next` reply's agents start here, headless, on their own model ----------
// Agent definitions (agents/<type>.md) give the model, effort, tools and system prompt; the brief and task are the prompt.
// The chat makes one call and reads one reply (done or needs-you), instead of carrying every step in its context.
if (cmd === 'run') {
  const self = fileURLToPath(import.meta.url);
  const pass = ['--dir', dir, ...(args.spec ? ['--spec', args.spec] : []), ...(args['no-push'] ? ['--no-push'] : [])];
  const agents = headless({ plugin, folder: b, cwd: dir });
  if (!agents.available()) fail(`The ${agents.claude} CLI isn't on PATH: use the next loop instead (build.mjs next).`);
  // Its own process id, so pausing the product can stop a build still running (session.mjs down).
  mkdirSync(b, { recursive: true }); writeFileSync(join(b, 'runner.pid'), String(process.pid));
  let last = [];
  for (let i = 0; i < 80; i++) {
    const r = sh(`"${process.execPath}" "${self}" next ${pass.map(quote).join(' ')}`);
    let o; try { o = JSON.parse(r.stdout); } catch { fail(`build.mjs next failed:\n${tail(r.out, 20)}`); }
    // A step left uncommitted work: the agents that made it commit it (once), then the loop goes on.
    if (o.step === 'commit' && last.length && !last.recommitted) {
      last = last.map((it) => ({ ...it, task: `Commit the changes you left uncommitted in ${it.cwd ?? dir} (or undo them if they're not meant to stay), then stop.` }));
      last.recommitted = true;
      await Promise.all(last.map((it) => agents.start(it, 'commit')));
      continue;
    }
    // Done, needs-you or commit: hand the chat the reply, with what each model cost.
    if (!o.run?.length) { console.log(JSON.stringify({ ...o, spent: agents.spent() }, null, 1)); process.exit(0); }
    last = o.run;
    // The runner then checks each one itself, on the next `next`.
    const done = await agents.all(o.run, o.step, Number(args['wait-hours'] ?? 6));
    if (done.error) fail(done.error);
  }
  fail('The run went 80 steps without finishing: look at .artifacts/build/run.json.');
}

// --- first-run: what the founder hears before a product's first build ---------------------------------------------------
if (cmd === 'first-run') {
  // A build leaves its record (run.json), kept in a build-<date> folder once done. The folder alone isn't one: the
  // design step makes its context pack there first (C6 skipped the notice after a design).
  // A fresh copy has no .artifacts (it isn't in git), but its committed STATE says it was built (C7).
  const state = existsSync(join(mainDir, 'product', 'STATE.md')) ? read(join(mainDir, 'product', 'STATE.md')) : '';
  const earlier = existsSync(ledgerFile) || (existsSync(join(mainDir, '.artifacts')) && readdirSync(join(mainDir, '.artifacts')).some((d) => /^build-/.test(d)))
    || /^stage:\s*building\b/im.test(state) || /^engineering:.*\bbuilt\b/im.test(state);
  const used = usage.start('build', mainDir).say;
  const phase = (() => { try { return JSON.parse(read(ledgerFile)).phase; } catch { return ''; } })();
  // Stopped partway (a power cut): it goes on from there, so the whole build's time would be wrong (C15).
  // A large app runs all of its own tests at every check: one feature in 31,000 lines took 80 minutes, not the 20–40 said.
  const lines = git('grep -I -c "" -- "*.ts" "*.tsx" "*.js" "*.jsx" "*.py" "*.rb" "*.go" "*.php" "*.java" "*.cs" "*.rs" "*.vue" "*.svelte" "*.swift" "*.kt"', mainDir).split(/\r?\n/).reduce((n, l) => n + (Number(l.match(/:(\d+)$/)?.[1]) || 0), 0);
  const large = lines > 10_000;
  const whole = large ? 'an hour to an hour and a half' : '30 minutes';
  const time = phase && phase !== 'done' ? `Carrying on where it stopped. A whole build takes about ${whole}, so this takes less.` : `About ${whole}${large ? ', as this is a large app' : ''}.`;
  reply({ do: earlier ? 'Say `say` to the founder now, before the next command.' : 'Say `say` to the founder now, then wait for their go before the next command.', first: !earlier, say: earlier ? `${time} ${used ? `${used} ` : ''}If a usage limit stops it, say **resume**.` : [
    'Before your first build, three things to know:',
    `- It takes about ${large ? 'an hour to an hour and a half, as this is a large app and all its tests run at each check' : '20–40 minutes'}. You can leave it running.`,
    '- Its helpers (agents) run commands on this computer without asking each time. They install packages, run tests and save your work with git. They work only in this product\'s folder.',
    `- It's a large job, and on a Pro plan it can reach your usage limit. If it does, it waits for the limit to reset, then continues.${used ? ` ${used}` : ''} I'll tell you what the build used when it's done.`,
    'Say **go** to start, or ask me anything first.',
  ].join('\n') });
}

// --- check-skeleton: the architect's own check before it finishes, so a second Opus pass is rarely needed -------------
if (cmd === 'check-skeleton') {
  const ledger = (() => { try { return JSON.parse(read(ledgerFile)); } catch { return null; } })();
  if (!ledger?.base) fail('No build has started here: the runner starts one (build.mjs run or next).');
  const problems = skeletonProblems(ledger);
  console.log(problems.length ? `NOT YET\n\n- ${problems.join('\n- ')}` : 'PASS: the skeleton passes the runner\'s checks');
  process.exit(problems.length ? 1 : 0);
}

// --- next -------------------------------------------------------------------------------------------------------------
if (cmd === 'status') { console.log(read(ledgerFile) || '{}'); process.exit(0); }
if (cmd !== 'next') fail('Usage: build.mjs next|run [--dir .] [--spec <spec.md>] [--no-push] | prove <packet> | check-skeleton | first-run | status');
if (!existsSync(join(dir, '.git'))) fail(`${dir} isn't a git repo.`);

let L = (() => { try { return JSON.parse(read(ledgerFile)); } catch { return null; } })();
if (!L || L.phase === 'done') {
  // A new build: last build's files move aside, then a branch of its own and the commit the review diffs from.
  if (L) move(b, `${b}-${L.finished?.slice(0, 19).replace(/[:T]/g, '-') ?? Date.now()}`);
  const current = git('branch --show-current');
  const main = git('symbolic-ref --short refs/remotes/origin/HEAD').replace(/^origin\//, '') || 'main';
  // Named after the feature: docs/specs/0001-reset-a-tally.md → reset-a-tally; features/reset/spec.md → reset.
  const file = args.spec ? basename(args.spec).replace(/\.md$/i, '').replace(/^\d+-/, '') : '';
  const named = file ? (file.toLowerCase() === 'spec' ? basename(dirname(resolve(dir, args.spec))) : file) : '';
  // A branch name git and the shell both take, whatever the file is called.
  const name = kebab(named) || `build-${new Date().toISOString().slice(0, 10)}`;
  const branch = current && ![main, 'main', 'master'].includes(current) ? current : `build/${name}`;
  if (branch !== current) sh(`git switch -c ${quote(branch)}`);
  if (git('branch --show-current') !== branch) fail(`Couldn't make the build branch ${branch} (does it exist already?). Switch to it, or to a new branch, and run next again.`);
  L = { phase: 'building', branch, main: [main, 'main', 'master'].includes(current) ? current : main, base: git('rev-parse HEAD'), spec: args.spec ?? '', push: !args['no-push'], started: now() };
  save(L);
}
if (args['no-push']) L.push = false;
if (args.spec) L.spec = args.spec;
if (L.phase === 'needs-you') {
  L.phase = 'building'; // the founder answered: carry on
  // A slow computer was the problem: run the suites again rather than read the old failure.
  // (A ledger saved before the flag existed keeps the error text.)
  if (Object.values(L.suites ?? {}).some((s) => s.slowStart || (!s.ok && SLOW_START.test(s.tail ?? '')))) { L.suites = await fullSuites(); save(L); }
}
const dirty = git('status --porcelain --untracked-files=no');
if (dirty) reply({ step: 'commit', say: `Uncommitted changes in ${dir}: the agent that made them should commit them (or undo them); then run next again.\n${dirty}` });
await checkPending(L);

// 1. The skeleton.
if (!L.skeleton) {
  // Without stories it can read, every "each story has a test" check below would pass with nothing checked.
  if (L.spec && !stories(L.spec).length) needsYou(L, `I can't find the spec's user stories, so nothing could show that each one was built. The build reads a numbered list under "## User stories" in ${L.spec}. Nothing was built yet.`, 'I put the stories in that form, without changing what they say, then the build starts.');
  const last = (L.log ?? []).filter((e) => e.step === 'skeleton').pop();
  if ((L.skeletonTries ?? 0) >= ROUNDS) needsYou(L, `The first step (the core of the app and its tests) didn't pass its checks after two tries. Your work so far is saved. What failed: ${last?.problems?.join('; ')}`, 'Go through the plan with the architect (the senior agent), then say "carry on".');
  const fix = last?.problems?.length ? ` Your last try didn't pass the runner's checks. Fix only these: ${last.problems.join(' | ')}` : '';
  L.pending = { step: 'skeleton', at: now() }; save(L);
  reply({ step: 'skeleton', run: [agentFor('architect', 'skeleton.md', `Spec: ${L.spec || 'the newest approved spec'}. The build's first commit: ${L.base}.${fix}`)], say: 'First: the core of the app, and the tests each part must pass.' });
}

// 2. The tickets: open ones that share no files run at once, each in its own copy; the rest one at a time.
const all = packets();
const open = all.filter((p) => L.tickets?.[p.id]?.status !== 'green');
if (open.length) {
  const stuck = open.find((p) => L.tickets[p.id].escalate && L.tickets[p.id].last?.agent === 'architect');
  if (stuck) needsYou(L, `One part (${stuck.id}) still fails its checks after two agents tried it. Everything else is saved. What failed:\n${L.tickets[stuck.id].feedback.slice(0, 800)}`, 'Go through it with the architect (the senior agent), or leave this part out of this build.');
  // Decided tickets (a builder's, first try, nothing sent back) that touch the same folder go to one builder, up to
  // GROUP_MAX: each fresh agent's start-up reading is paid once. A group runs alone in the main checkout, and the
  // runner still checks each ticket; one that fails is retried on its own.
  const decided = (p) => p.agent === 'builder' && !p.serial && p.files.length && !L.tickets[p.id].tries && !L.tickets[p.id].escalate;
  const folders = (p) => new Set(p.files.map((f) => dirname(f)));
  const group = [];
  if (GROUP_MAX > 1 && decided(open[0])) {
    group.push(open[0]);
    for (const p of open.slice(1)) {
      if (group.length >= GROUP_MAX) break;
      if (decided(p) && [...folders(p)].some((d) => group.some((q) => folders(q).has(d)))) group.push(p);
    }
  }
  if (group.length > 1) {
    const from = git('rev-parse HEAD');
    const ids = group.map((p) => p.id);
    const task = [`Packets, in this order: ${group.map((p) => join(dir, p.file)).join(', ')}; the context pack: ${join(b, 'context.md')}. Work in ${dir}.`,
      `They touch the same part of the code, so you do all ${group.length}: read what they share once, then finish one ticket at a time, with its own commit(s), and run its check before the next:`,
      ...group.map((p) => `${p.id}: node "${join(plugin, 'scripts', 'build.mjs')}" prove ${p.id} --dir "${dir}" --since ${from}.`),
      `If one ticket's test or interface is wrong, write the reason to ${join(b, 'needs-architect-<its id>.md')} and go on with the others: the architect takes that one next.`].join(' ');
    L.pending = { step: 'tickets', at: now(), items: [{ ids, agent: 'builder', from, w: null }] }; save(L);
    reply({ step: 'tickets', parallel: false, grouped: ids, run: [agentFor('builder', 'ticket.md', task)], say: `${all.length - open.length} of ${all.length} parts done. Next: ${ids.join(', ')}, together, because they change the same area.` });
  }
  const batch = [];
  for (const p of open) {
    if (batch.length && batch.some((q) => q.serial || p.serial || !p.files.length || !q.files.length || q.files.some((f) => p.files.includes(f)))) break;
    batch.push(p);
  }
  const parallel = batch.length > 1;
  const copies = await Promise.all(batch.map((p, n) => (L.tickets[p.id].w || parallel ? worktree(L, p, n, L.tickets[p.id].w) : null)));
  const items = batch.map((p, n) => {
    const t = L.tickets[p.id];
    const agent = t.escalate || p.agent === 'architect' ? 'architect' : 'builder';
    const w = copies[n];
    const handBack = agent === 'builder' ? ` If a test or interface is wrong and you stop with "needs architect", first write the reason to ${join(b, `needs-architect-${p.id}.md`)}: the architect takes the ticket next.` : '';
    const where = w ? `Work only in ${w.folder} (your own copy of the repo, on branch ${w.branch}): read, edit, run and commit there, never in ${dir}. Browser tests there: PW_PORT=${w.port}.` : `Work in ${dir}.`;
    const from = git('rev-parse HEAD', w?.folder ?? dir);
    const prove = `Your check, the same one the runner makes: node "${join(plugin, 'scripts', 'build.mjs')}" prove ${p.id} --dir "${w?.folder ?? dir}" --since ${from}${w ? ` (with PW_PORT=${w.port})` : ''}.`;
    const task = [`Packet: ${join(dir, p.file)}; the context pack: ${join(b, 'context.md')}.`, where, prove + handBack, t.feedback ? `Your last try didn't pass the runner's check. Fix this:\n${t.feedback}` : ''].filter(Boolean).join(' ');
    return { id: p.id, agent, from, w, task };
  });
  L.pending = { step: 'tickets', at: now(), items: items.map(({ task: _t, ...i }) => i) }; save(L);
  reply({ step: 'tickets', parallel, run: items.map((i) => agentFor(i.agent, 'ticket.md', i.task, i.w?.folder)), say: `${all.length - open.length} of ${all.length} parts done. ${parallel ? `Next: ${items.length} parts at the same time.` : `Next: ${items[0].id}.`}` });
}

// 3. The review (with the full suites run first, so it sees them), the fixes, and a re-review of the fixes.
if (!L.reviews) {
  // Do the tests catch wrong code? A sample of small deliberate bugs in what changed, each run against the build's tests.
  // It runs in its own copy of the repo, alongside the suites, so the review doesn't wait for it and no mutant can
  // reach the files the browser tests and the build are reading.
  const mutation = (c.testFiles || c.test) ? mutateInCopy(L) : Promise.resolve({ skipped: 'no unit test command' });
  L.suites = await fullSuites();
  L.mutation = await mutation;
  if (L.suites.test?.ok === false) L.mutation = { skipped: 'the unit tests fail' };
  reviewInput(L);
  L.risky = risky(L.base);
  const s = Object.entries(L.suites).map(([k, v]) => `${k} ${v.ok ? 'pass' : 'FAIL'}${v.tests ? ` ${v.tests}` : ''}`).join(' · ');
  L.pending = { step: 'review', at: now() }; save(L);
  const given = `The build's first commit: ${L.base}. The runner ran the full suites (${s}) and wrote what changed to .artifacts/build/review-input.md: start there, and don't run the suites again.`;
  // A big change is more than one reviewer can cover: past SPLIT_LINES changed lines, Sonnet reviewers take one
  // ticket's files each (line-level: tests, standards, smells), and the Opus reviewer keeps the whole-change view.
  const size = changedLines(L.base);
  const slices = size > SPLIT_LINES ? packets().filter((k) => k.files.length) : [];
  const split = slices.length > 1;
  const run = [agentFor('architect', 'review.md', split ? `${given} This change is ${size} lines, so it's split: other reviewers check each ticket's files line by line. You review the whole: the spec, the threat model's guards, security, how the parts fit. Skip line-level style.` : given)];
  if (split) slices.forEach((k, n) => run.push(agentFor('builder', 'review.md', `${given} Slice review: you check only ${k.files.join(', ')} (ticket ${k.id}, packet ${join(dir, k.file)}) against its packet, its tests and the repo's standards. Read the diff of those files only. Write .artifacts/build/review-part-${n + 1}.md in the same format.`)));
  // Risky paths get a second, independent reviewer whose only job is to break them.
  if (L.risky.length) run.push(agentFor('architect', 'review.md', `${given} Attack review: you are the second reviewer, and you look only for ways to break ${L.risky.slice(0, 12).join(', ')} (access by the wrong user, bypassed checks, data lost or leaked, replayed or forged requests, secrets exposed). Prove each finding with a failing test or an exact request. Write .artifacts/build/review-attack.md in the same format.`));
  reply({ step: 'review', parallel: run.length > 1, run, say: `Every part passed its checks. Next: the code review${split ? `, by ${run.length} reviewers, because the change is large (${size} lines)` : run.length > 1 ? ', with a second reviewer for the sensitive parts' : ''}.` });
}
const slow = Object.entries(L.suites ?? {}).filter(([, s]) => !s.ok && s.slowStart);
if (slow.length) needsYou(L, `The browser tests couldn't start the app in time, twice (over 2 minutes each). That's this computer being slow or busy, not your code: nothing was sent to be fixed. Your work is saved.`, 'Close other heavy apps (or restart the computer), then say "carry on": the tests run again.');
const red = Object.entries(L.suites ?? {}).filter(([, s]) => !s.ok);
const findings = openFindings();
const untested = stories(L.spec).filter((s) => !testedStories().has(s));
const work = [...red.map(([k, s]) => `[P1] the full ${k} fails:\n${s.tail}`), ...findings.lines,
  ...(L.testEdits?.length ? [`[P1] the last fixes changed the review's failing test(s) ${L.testEdits.join(', ')}: put them back and fix the code instead (agent: architect)`] : []),
  ...(untested.length ? [`[P2] no test names user stories ${untested.join(', ')}: tag the title of a test that proves story n with [S<n>] (agent: architect)`] : [])];
if (work.length) {
  // A fix round that committed nothing has nothing to re-review: the fixes go out again, with why.
  if (L.lastStep === 'fixes' && !L.fixesEmpty) {
    // The fixes are in and the suites re-ran: a short second review of the fix diff only.
    L.lastStep = 're-review'; L.pending = { step: 'review', at: now() }; save(L);
    // Checking named fixes against named findings is routine: Sonnet, unless the fixes touch a risky path.
    const who = risky(L.fixFrom).length ? 'architect' : 'builder';
    const files = findings.file === 'review.md' && existsSync(join(b, 'review-attack.md')) ? 'review.md and review-attack.md' : findings.file ?? 'review.md';
    reply({ step: 're-review', run: [agentFor(who, 'review.md', `Re-review: only the diff since ${L.fixFrom}. Check each finding in ${files} is fixed, add any the fixes caused, and write .artifacts/build/review-${(L.fixRounds ?? 0) + 1}.md in the same format. Suites after the fixes: ${Object.entries(L.suites).map(([k, v]) => `${k} ${v.ok ? 'pass' : 'FAIL'}`).join(' · ')}. Don't run them.`)], say: 'Checking the fixes.' });
  }
  if ((L.fixRounds ?? 0) >= ROUNDS) needsYou(L, `After ${ROUNDS} rounds of fixes, ${work.length} problem(s) remain, ${findings.p1} of them serious (P1). Your work is saved. The first: ${work[0].split('\n')[0]}`, 'Fix the serious ones with the architect. A smaller one (P2) can wait: mark it [deferred: why] in the review, and it becomes an issue for later.');
  const byAgent = {};
  for (const w of work) (byAgent[fixerFor(w)] ??= []).push(w);
  L.findingTests = [...new Set([...(L.findingTests ?? []), ...work.map(findingTest).filter(Boolean)])];
  L.fixers = Object.keys(byAgent);
  if (L.findingTests.length) L.reviewTestsAt ??= git('rev-parse HEAD');
  L.lastStep = 'fixes'; L.fixFrom = git('rev-parse HEAD'); L.pending = { step: 'fixes', at: now() }; save(L);
  reply({ step: 'fixes', parallel: false, run: Object.entries(byAgent).map(([type, ws]) => agentFor(type, 'ticket.md', `${L.fixesEmpty ? 'The last round committed nothing, so nothing was fixed: commit each fix this time. ' : ''}Fix these in ${dir}, one commit each (a bug: a failing test first; a finding with test: <file> already has its failing test, written by the reviewer: make it pass without changing it; never weaken a test). Files under .claude/ can't be edited directly: the verification skill's key flows change only through node "${join(plugin, 'scripts', 'verify-skill.mjs')}" --dir . --flows <a file of flow lines>.\n${ws.join('\n')}`)), say: `${work.length} problem(s) to fix (round ${(L.fixRounds ?? 0) + 1} of ${ROUNDS}).` });
}

// The feature map in the verification skill follows the code: every screen and how a user reaches it.
if (!L.featureMap) {
  if (existsSync(join(dir, '.claude', 'skills', 'verify-app', 'SKILL.md'))) {
    sh(`"${process.execPath}" "${join(plugin, 'scripts', 'verify-skill.mjs')}" --dir . --features`);
    if (git('status --porcelain -- .claude')) { sh('git add .claude/skills/verify-app/SKILL.md'); sh('git commit -q -m "Feature map: the screens this build added"'); }
  }
  L.featureMap = true; save(L);
}

// The secret scan, over every commit this build made, before anything ships. The commit hook misses a commit staged
// in the same command (agents' usual `git add -A && git commit`), and a build kept on this computer never pushes, so
// the push check never runs: this is the one place every build passes. The key itself is never repeated.
{
  const report = join(b, 'gitleaks.json');
  refreshPath(); // installed a moment ago, on the founder's yes
  const scan = sh(`gitleaks detect --source . --log-opts ${quote(`${L.base}..HEAD`)} --no-banner --redact --exit-code 3 --report-format json --report-path ${quote(report)}`);
  if (scan.code === 3) {
    let found = []; try { found = JSON.parse(read(report)); } catch { /* the count below still stops it */ }
    const where = [...new Set(found.map((f) => `${f.File}:${f.StartLine}`))].slice(0, 5).join(', ') || 'see .artifacts/build/gitleaks.json';
    L.secretScan = { ok: false, at: now() };
    needsYou(L, `A key or password is in this build's saved work (${where}). Nothing was sent anywhere: nothing has been pushed.`, 'Ask me to take it out: I\'ll move it to your app\'s settings file (.env, which is never saved to git) and rewrite this build\'s commits so no copy is left. If it\'s a false alarm (a test value), say so and I\'ll mark it in .gitleaksignore. Then say "carry on".');
  }
  L.secretScan = scan.code === 0 ? { ok: true, at: now() } : { ok: null, why: /not recognized|not found|ENOENT/i.test(scan.out) || scan.code === 127 || scan.code === 9009 ? 'the checker, gitleaks, isn\'t installed' : `gitleaks stopped: ${tail(scan.out, 1)}` };
  save(L);
}

// 4. Ship: the pull request and its CI, when there's a GitHub remote and pushing is allowed.
const remote = sh('git remote get-url origin').code === 0;
if (remote && L.push && !L.ci?.ok) {
  if (!L.secretScan.ok) needsYou(L, `The build is finished and saved on this computer, but the check for passwords and keys couldn't run, so nothing was uploaded (${L.secretScan.why}).`, 'Shall I install the free checker (gitleaks) and carry on? Or say "keep it on this computer" to finish without uploading.');
  if ((L.ciRounds ?? 0) >= ROUNDS) needsYou(L, `The online checks (CI) still fail after ${ROUNDS} rounds of fixes. Your work is saved. The first error: ${lines(L.ci?.tail ?? '')[0] ?? ''}`, 'Go through the pull request\'s checks with the architect.');
  sh(`git push -q -u origin ${quote(L.branch)}`);
  if (!L.pr) {
    const existing = sh(`gh pr view ${quote(L.branch)} --json url -q .url`).out.trim();
    L.pr = /^https:/.test(existing) ? existing : lines(sh(`gh pr create --head ${quote(L.branch)} --fill`).out).find((l) => /^https:/.test(l)) ?? '';
  }
  // CI registers its runs a little after the push: wait until there are runs for this commit, or the watch would read
  // the last commit's results (or "no checks") instead.
  const sha = git('rev-parse HEAD');
  for (let i = 0; i < 8 && !Number(sh(`gh run list --commit ${sha} --json databaseId -q length`).stdout.trim()); i++) sleep(10_000);
  let w;
  for (let i = 0; i < 4; i++) { w = sh(`gh pr checks ${quote(L.branch)} --watch --fail-fast`); if (!/no checks reported/i.test(w.out)) break; sleep(15_000); }
  const none = /no checks reported/i.test(w.out);
  L.ci = { ok: w.code === 0 || none, none, tail: tail(w.out, 15), at: now() };
  if (!L.ci.ok) {
    const id = sh(`gh run list --branch ${quote(L.branch)} --limit 1 --json databaseId -q ".[0].databaseId"`).out.trim();
    const log = id ? sh(`gh run view ${id} --log-failed`).out : L.ci.tail;
    L.pending = { step: 'ci-fix', at: now() }; save(L);
    reply({ step: 'ci-fix', run: [agentFor('builder', 'ticket.md', `CI fails on the pull request ${L.pr}. Reproduce it here (${dir}), fix it, commit. The failing log ends:\n${tail(log, 40)}`)], say: 'The online checks failed. I\'m fixing them now.' });
  }
}

// 5. Done, with a one-page report and whether the change can simply be undone.
L.phase = 'done'; L.finished = now(); save(L);
const ci = L.ci ? (L.ci.none ? 'no checks' : 'green') : (remote ? 'not pushed (--no-push)' : 'no GitHub remote');
const tests = Object.fromEntries(Object.entries(L.suites ?? {}).filter(([, v]) => v.tests).map(([k, v]) => [k, v.tests]));
const mutation = L.mutation?.mutants ? `${L.mutation.killed}/${L.mutation.mutants} caught` : 'not run';
const doors = oneWay(lines(git(`diff --name-only ${L.base} HEAD`)));
const why = plainDoors(doors);
const undo = doors.length
  ? `This change **can't easily be undone**: it ${why.join(' and ') || 'changes saved data or payments'}. Try it carefully before you say yes.`
  : L.pr ? 'This change **can be undone** with one click after you merge it, if anything looks wrong.'
    : 'This change **can be undone** after you add it: say so if anything looks wrong, and I\'ll take it out.';
// Where the work is and what their yes does. Left out, the chat guessed ("straight onto main, you can't undo it"; C8).
const where = `It's in its own copy on ${L.pr ? 'GitHub' : 'this computer'}, waiting for your yes. Your app's main version hasn't changed.`;
const ask = L.pr ? 'Shall I merge it into your app\'s main version?' : 'Shall I add it to your app\'s main version?';
const onYes = L.pr ? `gh pr merge ${L.pr} --merge` : `git switch ${L.main ?? 'main'} && git merge --no-ff --no-edit ${/^[\w./-]+$/.test(L.branch) ? L.branch : quote(L.branch)}`;
// For the founder: what people can now do (the spec's stories), and how to see it before saying yes. The technical
// detail stays in the report, under "For the curious".
const whatsNew = storyLines(L.spec);
const tryIt = tryItLine(L.pr, L.pr ? sh(`gh pr view ${L.pr} --json statusCheckRollup,comments`).out : '');
writeReport(L, { ci, tests, mutation, undo, doors, whatsNew, tryIt });
reply({ step: 'done', pr: L.pr ?? '', ci, tests, mutation, reviews: L.reviews, fixRounds: L.fixRounds ?? 0,
  whatsNew, tryIt, where, undoable: !doors.length, undo, ask, onYes, report: '.artifacts/build/report.md', usage: usage.end('build', mainDir).say, say: 'Built and reviewed. Every check passed.' });

/** The build on one page: what ran, how long it took, what the reviews found, the tests and the pull request. */
function writeReport(L, { ci, tests, mutation, undo, doors, whatsNew, tryIt }) {
  const agents = lines(read(join(b, 'agents.jsonl'))).map((l) => { try { return JSON.parse(l); } catch { return {}; } }).filter((e) => e.model);
  const minutes = Math.round((Date.parse(L.finished) - Date.parse(L.started)) / 60_000);
  // A build that waited (a power cut, a usage limit, a night) took far longer end to end than the agents worked.
  const worked = Math.round(agents.reduce((n, e) => n + (e.seconds ?? 0), 0) / 60);
  const took = minutes - worked > 60 ? `${worked ? `about ${worked} min of agents' work, ` : ''}${minutes} min end to end, with a pause` : `about ${minutes} min`;
  const reviewFiles = existsSync(b) ? readdirSync(b).filter((f) => /^review(-[\w-]+)?\.md$/.test(f) && f !== 'review-input.md') : [];
  const all = reviewFiles.flatMap((f) => read(join(b, f)).split(/\r?\n/));
  // Each finding once: a re-review's "fixed" line repeats one the first review already counted.
  const sev = (s) => all.filter((l) => l.includes(`[${s}]`) && !markedFixed(l)).length;
  const tickets = Object.entries(L.tickets ?? {});
  const name = read(join(dir, 'README.md')).match(/^#\s+(.+)$/m)?.[1].trim() || basename(dir);
  const body = [
    `# What's new in ${name}`, '',
    ...(whatsNew.length ? whatsNew.map((s) => `- ${s}`) : ['- The changes in the spec.']), '',
    `**${tryIt}**`, '', undo, '',
    '## For the curious', '',
    `- **Pull request:** ${L.pr || '— (not pushed)'} · CI ${ci}`,
    `- **Took:** ${took}${agents.length ? ` · ${agents.length} agents` : ''}`,
    `- **Tickets:** ${tickets.length ? `${tickets.length} (${tickets.map(([id, t]) => `ticket ${id}: ${t.status}${t.tries > 1 ? `, ${t.tries} tries` : ''}`).join(', ')})` : 'none (the core built the whole spec)'}`,
    `- **Tests:** ${Object.entries(tests).map(([k, v]) => `${k} ${v}`).join(' · ') || '—'} · mutation sample ${mutation}`,
    `- **Review found:** ${sev('P1')} serious (P1), ${sev('P2')} to fix (P2), ${sev('P3')} notes (P3) · ${L.reviews ?? 0} review(s), ${L.fixRounds ?? 0} fix round(s)`,
    `- **Secret scan:** ${L.secretScan?.ok ? 'no keys or passwords in this build\'s commits' : `not run (${L.secretScan?.why ?? 'no result'})`}`,
    ...(doors.length ? [`- **Hard to undo, because of:** ${doors.slice(0, 8).join(', ')}${doors.length > 8 ? ', …' : ''}`] : []),
    '', '## Steps', ...(L.log ?? []).map((e) => `- ${e.checked?.slice(11, 16) ?? ''} ${e.step}${e.ok === false ? ' (sent back)' : ''}`),
  ];
  writeFileSync(join(b, 'report.md'), `${body.join('\n')}\n`);
}
