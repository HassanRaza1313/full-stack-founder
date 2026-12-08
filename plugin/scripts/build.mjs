#!/usr/bin/env node
// The build loop, run by code rather than by the chat's memory: the chat calls `next`, starts the agents it lists,
// and calls `next` again. Each call first checks the last step by re-running its proof itself (the tests, lint, types,
// the full suites, CI), records the result in .artifacts/build/run.json (only this script writes it), then says what
// comes next. Nothing counts as done on an agent's word.
//   node build.mjs next [--dir .] [--spec <spec.md>] [--no-push]   → { step, run: [{agent, brief, task}], parallel, say }
//   node build.mjs status [--dir .]                                → the ledger
// Packets (.artifacts/build/tickets/<n>.md) start with lines the runner reads:
//   agent: builder|architect · files: a, b · tests: <unit test files, or none> · e2e: <browser spec files, or none>
//   stories: 1, 4 (the spec's user stories it proves) · serial: yes (shares a database or other state: never at once)
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fail, parseArgs, productDir } from './lib.mjs';

const args = parseArgs();
const [cmd] = args._;
const dir = resolve(args.dir ?? '.');
const plugin = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const briefs = join(plugin, 'skills', 'build', 'briefs');
const b = join(dir, '.artifacts', 'build');
const ledgerFile = join(b, 'run.json');
const ROUNDS = 2; // builder tries per ticket before the architect takes it; fix rounds after the review; CI fix rounds
const BASE_PORT = 3100;

const read = (p) => { try { return readFileSync(p, 'utf8').replace(/^﻿/, ''); } catch { return ''; } };
const save = (l) => { mkdirSync(b, { recursive: true }); writeFileSync(ledgerFile, `${JSON.stringify(l, null, 1)}\n`); };
const now = () => new Date().toISOString();
const sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const tail = (s, n = 25) => String(s ?? '').trim().split(/\r?\n/).slice(-n).join('\n');
/** A shell line in a folder: exit code and output. */
const sh = (line, cwd = dir, env = {}) => {
  const r = spawnSync(line, { cwd, shell: true, encoding: 'utf8', env: { ...process.env, NEXT_TELEMETRY_DISABLED: '1', CI: '1', ...env }, timeout: 25 * 60_000, maxBuffer: 64 * 1024 * 1024 });
  return { code: r.status ?? 1, out: `${r.stdout ?? ''}\n${r.stderr ?? ''}`, stdout: r.stdout ?? '' };
};
const git = (a, cwd = dir) => sh(`git ${a}`, cwd).stdout.trim(); // output only: an error's text is never a value
const list = (v) => String(v ?? '').split(',').map((s) => s.trim()).filter((s) => s && s !== 'none');
const quote = (f) => `"${f}"`;
const lines = (s) => String(s).split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

// --- The product's commands (services.json) -------------------------------------------------------------------------
const services = (() => { try { return JSON.parse(read(join(productDir(dir), 'services.json'))); } catch { return {}; } })();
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
function stories(spec) {
  const section = read(resolve(dir, spec || '.none')).split(/^## /m).find((s) => /^User stories/i.test(s)) ?? '';
  return [...section.matchAll(/^(\d+)\.\s/gm)].map((m) => m[1]);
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

/** The full suites, once, from the product's own commands. */
function fullSuites() {
  const out = {};
  for (const k of ['check', 'typecheck', 'test', 'e2e', 'build']) {
    if (!c[k]) continue;
    const r = sh(c[k], dir, { PW_PORT: String(BASE_PORT) });
    out[k] = { ok: r.code === 0, tests: counts(r.out), tail: r.code === 0 ? '' : tail(r.out, 20) };
  }
  return out;
}
/** [P1]/[P2] lines still open in the newest review file (a [deferred: why] mark leaves one for an issue). */
function openFindings() {
  const files = existsSync(b) ? readdirSync(b).filter((f) => /^review(-\d+)?\.md$/.test(f)) : [];
  const newest = files.sort((x, y) => Number(x.match(/\d+/)?.[0] ?? 1) - Number(y.match(/\d+/)?.[0] ?? 1)).pop();
  const open = read(join(b, newest ?? '.none')).split(/\r?\n/).filter((l) => /\[P[12]\]/.test(l) && !/\[deferred:/i.test(l));
  return { file: newest, lines: open, p1: open.filter((l) => /\[P1\]/.test(l)).length };
}

// --- Copies of the repo for tickets that run at once ------------------------------------------------------------------
const wtRoot = join(dirname(dir), `.${basename(dir)}-tickets`);
function worktree(L, p, n) {
  const w = { folder: join(wtRoot, p.id), branch: `${L.branch}--${p.id}`, port: BASE_PORT + 10 * (n + 1) };
  if (!existsSync(w.folder)) {
    sh(`git worktree add -q -B ${quote(w.branch)} ${quote(w.folder)} HEAD`);
    if (c.install) sh(`${c.install} --prefer-offline`, w.folder);
  }
  return w;
}
const dropWorktree = (w) => { sh(`git worktree remove --force ${quote(w.folder)}`); sh(`git branch -D ${quote(w.branch)}`); };

// --- Replies ----------------------------------------------------------------------------------------------------------
const agentFor = (type, brief, task) => ({ agent: type, brief: join(briefs, brief), task });
const reply = (o) => { console.log(JSON.stringify(o, null, 1)); process.exit(0); };
function needsYou(L, say, recommend) { L.phase = 'needs-you'; L.question = say; save(L); reply({ step: 'needs-you', say, recommend }); }

/** Checks what the chat was last told to run, by running its proof, and records it. */
function checkPending(L) {
  const p = L.pending; if (!p) return;
  L.pending = null;
  const at = { step: p.step, started: p.at, checked: now() };
  if (p.step === 'skeleton') {
    const ps = packets(); const problems = [];
    if (git('rev-parse HEAD') === L.base) problems.push('nothing committed on the build branch');
    for (const f of ['context.md', 'plan-review.md', 'flows.md']) if (!existsSync(join(b, f))) problems.push(`.artifacts/build/${f} missing`);
    if (!ps.length) problems.push('no packets in .artifacts/build/tickets/');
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
    const owned = new Set(ps.flatMap((k) => k.stories));
    const unowned = stories(L.spec).filter((s) => !owned.has(s));
    if (unowned.length && !/stories not built/i.test(read(join(b, 'plan-review.md'))))
      problems.push(`user stories no packet proves: ${unowned.join(', ')} (add them to a packet's stories: line, or list them under "Stories not built" in plan-review.md with why)`);
    at.ok = !problems.length; at.problems = problems;
    if (at.ok) { L.skeleton = git('rev-parse HEAD'); L.tickets = Object.fromEntries(ps.map((k) => [k.id, { status: 'open', tries: 0 }])); }
    else L.skeletonTries = (L.skeletonTries ?? 0) + 1;
  }
  if (p.step === 'tickets') {
    for (const item of p.items) {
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
      if (problems.length) Object.assign(t, { status: 'open', feedback: problems.join('\n\n').slice(0, 3000), escalate: t.tries >= ROUNDS, w: item.w });
      else Object.assign(t, { status: 'green', feedback: '', w: null, commit: git('rev-parse HEAD') });
      at[item.id] = t.status;
    }
  }
  if (p.step === 'fixes') { L.fixRounds = (L.fixRounds ?? 0) + 1; L.suites = fullSuites(); at.suites = L.suites; }
  if (p.step === 'review') L.reviews = (L.reviews ?? 0) + 1;
  if (p.step === 'ci-fix') L.ciRounds = (L.ciRounds ?? 0) + 1;
  (L.log ??= []).push(at);
  save(L);
}

// --- next -------------------------------------------------------------------------------------------------------------
if (cmd === 'status') { console.log(read(ledgerFile) || '{}'); process.exit(0); }
if (cmd !== 'next') fail('Usage: build.mjs next [--dir .] [--spec <spec.md>] [--no-push] | status');
if (!existsSync(join(dir, '.git'))) fail(`${dir} isn't a git repo.`);

let L = (() => { try { return JSON.parse(read(ledgerFile)); } catch { return null; } })();
if (!L || L.phase === 'done') {
  // A new build: last build's files move aside, then a branch of its own and the commit the review diffs from.
  if (L) renameSync(b, `${b}-${L.finished?.slice(0, 19).replace(/[:T]/g, '-') ?? Date.now()}`);
  const current = git('branch --show-current');
  const main = git('symbolic-ref --short refs/remotes/origin/HEAD').replace(/^origin\//, '') || 'main';
  const name = args.spec ? basename(dirname(resolve(dir, args.spec))) : `build-${new Date().toISOString().slice(0, 10)}`;
  const branch = current && ![main, 'main', 'master'].includes(current) ? current : `build/${name}`;
  if (branch !== current) sh(`git switch -c ${quote(branch)}`);
  if (git('branch --show-current') !== branch) fail(`Couldn't make the build branch ${branch} (does it exist already?). Switch to it, or to a new branch, and run next again.`);
  L = { phase: 'building', branch, base: git('rev-parse HEAD'), spec: args.spec ?? '', push: !args['no-push'], started: now() };
  save(L);
}
if (args['no-push']) L.push = false;
if (args.spec) L.spec = args.spec;
if (L.phase === 'needs-you') L.phase = 'building'; // the founder answered: carry on
const dirty = git('status --porcelain --untracked-files=no');
if (dirty) reply({ step: 'commit', say: `Uncommitted changes in ${dir}: the agent that made them should commit them (or undo them); then run next again.\n${dirty}` });
checkPending(L);

// 1. The skeleton.
if (!L.skeleton) {
  const last = (L.log ?? []).filter((e) => e.step === 'skeleton').pop();
  if ((L.skeletonTries ?? 0) >= ROUNDS) needsYou(L, `The skeleton failed its checks twice: ${last?.problems?.join('; ')}`, 'Go through .artifacts/build/plan-review.md and the packets with the architect, then say "carry on".');
  const fix = last?.problems?.length ? ` Your last try didn't pass the runner's checks. Fix only these: ${last.problems.join(' | ')}` : '';
  L.pending = { step: 'skeleton', at: now() }; save(L);
  reply({ step: 'skeleton', run: [agentFor('architect', 'skeleton.md', `Spec: ${L.spec || 'the newest approved spec'}. The build's first commit: ${L.base}.${fix}`)], say: 'The core, every ticket\'s failing tests, and one packet per ticket.' });
}

// 2. The tickets: open ones that share no files run at once, each in its own copy; the rest one at a time.
const all = packets();
const open = all.filter((p) => L.tickets?.[p.id]?.status !== 'green');
if (open.length) {
  const stuck = open.find((p) => L.tickets[p.id].escalate && L.tickets[p.id].last?.agent === 'architect');
  if (stuck) needsYou(L, `Ticket ${stuck.id} failed its checks with the builder and then the architect:\n${L.tickets[stuck.id].feedback.slice(0, 800)}`, 'Look at it with the architect, or drop the ticket from this build.');
  const batch = [];
  for (const p of open) {
    if (batch.length && batch.some((q) => q.serial || p.serial || !p.files.length || !q.files.length || q.files.some((f) => p.files.includes(f)))) break;
    batch.push(p);
  }
  const parallel = batch.length > 1;
  const items = batch.map((p, n) => {
    const t = L.tickets[p.id];
    const agent = t.escalate || p.agent === 'architect' ? 'architect' : 'builder';
    const w = t.w ?? (parallel ? worktree(L, p, n) : null);
    const where = w ? `Work only in ${w.folder} (your own copy of the repo, on branch ${w.branch}): read, edit, run and commit there, never in ${dir}. Browser tests there: PW_PORT=${w.port}.` : `Work in ${dir}.`;
    const task = [`Packet: ${p.file}.`, where, t.feedback ? `Your last try didn't pass the runner's check. Fix this:\n${t.feedback}` : ''].filter(Boolean).join(' ');
    return { id: p.id, agent, from: git('rev-parse HEAD', w?.folder ?? dir), w, task };
  });
  L.pending = { step: 'tickets', at: now(), items: items.map(({ task: _t, ...i }) => i) }; save(L);
  reply({ step: 'tickets', parallel, run: items.map((i) => agentFor(i.agent, 'ticket.md', i.task)), say: `${all.length - open.length} of ${all.length} tickets done; ${parallel ? `${items.length} at once` : `now ${items[0].id}`}.` });
}

// 3. The review (with the full suites run first, so it sees them), the fixes, and a re-review of the fixes.
if (!L.reviews) {
  L.suites = fullSuites();
  const s = Object.entries(L.suites).map(([k, v]) => `${k} ${v.ok ? 'pass' : 'FAIL'}${v.tests ? ` ${v.tests}` : ''}`).join(' · ');
  L.pending = { step: 'review', at: now() }; save(L);
  reply({ step: 'review', run: [agentFor('architect', 'review.md', `The build's first commit: ${L.base}. The runner ran the full suites: ${s}. Don't run them again; a failure is in .artifacts/build/run.json (suites).`)], say: 'Every ticket passed its checks; the review is next.' });
}
const red = Object.entries(L.suites ?? {}).filter(([, s]) => !s.ok);
const findings = openFindings();
const untested = stories(L.spec).filter((s) => !testedStories().has(s));
const work = [...red.map(([k, s]) => `[P1] the full ${k} fails:\n${s.tail}`), ...findings.lines,
  ...(untested.length ? [`[P2] no test names user stories ${untested.join(', ')}: tag the title of a test that proves story n with [S<n>] (agent: architect)`] : [])];
if (work.length) {
  if (L.lastStep === 'fixes') {
    // The fixes are in and the suites re-ran: a short second review of the fix diff only.
    L.lastStep = 're-review'; L.pending = { step: 'review', at: now() }; save(L);
    reply({ step: 're-review', run: [agentFor('architect', 'review.md', `Re-review: only the diff since ${L.fixFrom}. Check each finding in ${findings.file ?? 'review.md'} is fixed, add any the fixes caused, and write .artifacts/build/review-${(L.fixRounds ?? 0) + 1}.md in the same format. Suites after the fixes: ${Object.entries(L.suites).map(([k, v]) => `${k} ${v.ok ? 'pass' : 'FAIL'}`).join(' · ')}. Don't run them.`)], say: 'Checking the fixes.' });
  }
  if ((L.fixRounds ?? 0) >= ROUNDS) needsYou(L, `After ${ROUNDS} rounds of fixes, ${work.length} problem(s) remain (${findings.p1} P1). The first: ${work[0].split('\n')[0]}`, 'Fix the P1s with the architect, or mark a P2 [deferred: why] in the review to file it as an issue.');
  const byAgent = {};
  for (const w of work) (byAgent[/agent:\s*architect/i.test(w) ? 'architect' : 'builder'] ??= []).push(w);
  L.lastStep = 'fixes'; L.fixFrom = git('rev-parse HEAD'); L.pending = { step: 'fixes', at: now() }; save(L);
  reply({ step: 'fixes', parallel: false, run: Object.entries(byAgent).map(([type, ws]) => agentFor(type, 'ticket.md', `Fix these in ${dir}, one commit each (a bug: a failing test first; never weaken a test):\n${ws.join('\n')}`)), say: `${work.length} problem(s) to fix (round ${(L.fixRounds ?? 0) + 1} of ${ROUNDS}).` });
}

// 4. Ship: the pull request and its CI, when there's a GitHub remote and pushing is allowed.
const remote = sh('git remote get-url origin').code === 0;
if (remote && L.push && !L.ci?.ok) {
  if ((L.ciRounds ?? 0) >= ROUNDS) needsYou(L, `CI still fails after ${ROUNDS} rounds of fixes: ${lines(L.ci?.tail ?? '')[0] ?? ''}`, 'Go through the pull request\'s checks with the architect.');
  sh(`git push -q -u origin ${quote(L.branch)}`);
  if (!L.pr) {
    const existing = sh(`gh pr view ${quote(L.branch)} --json url -q .url`).out.trim();
    L.pr = /^https:/.test(existing) ? existing : lines(sh(`gh pr create --head ${quote(L.branch)} --fill`).out).find((l) => /^https:/.test(l)) ?? '';
  }
  // CI registers its checks a little after the push: ask again before taking "no checks" at its word.
  let w;
  for (let i = 0; i < 4; i++) { w = sh(`gh pr checks ${quote(L.branch)} --watch --fail-fast`); if (!/no checks reported/i.test(w.out)) break; sleep(15_000); }
  const none = /no checks reported/i.test(w.out);
  L.ci = { ok: w.code === 0 || none, none, tail: tail(w.out, 15), at: now() };
  if (!L.ci.ok) {
    const id = sh(`gh run list --branch ${quote(L.branch)} --limit 1 --json databaseId -q ".[0].databaseId"`).out.trim();
    const log = id ? sh(`gh run view ${id} --log-failed`).out : L.ci.tail;
    L.pending = { step: 'ci-fix', at: now() }; save(L);
    reply({ step: 'ci-fix', run: [agentFor('builder', 'ticket.md', `CI fails on the pull request ${L.pr}. Reproduce it here (${dir}), fix it, commit. The failing log ends:\n${tail(log, 40)}`)], say: 'CI failed; fixing it.' });
  }
}

// 5. Done.
L.phase = 'done'; L.finished = now(); save(L);
reply({ step: 'done', pr: L.pr ?? '', ci: L.ci ? (L.ci.none ? 'no checks' : 'green') : (remote ? 'not pushed (--no-push)' : 'no GitHub remote'),
  tests: Object.fromEntries(Object.entries(L.suites ?? {}).filter(([, v]) => v.tests).map(([k, v]) => [k, v.tests])),
  reviews: L.reviews, fixRounds: L.fixRounds ?? 0, say: 'Built, reviewed, and every check passed (the runner ran them itself).' });
