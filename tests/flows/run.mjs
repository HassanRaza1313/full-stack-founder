#!/usr/bin/env node
// Flow tests: plays founder journeys against the plugin (flow-tests/plan.md). Each case is a real conversation: the
// plugin's chat (`claude -p --plugin-dir`), a founder stand-in that answers from a fact sheet, then the fixed checks,
// a judge, the disk checks and the never rules. Built for long runs on a Pro plan:
// - a record of the run (run.json), written after every turn: a run cut off (a power cut, a restart) resumes from its
//   last completed turn with --resume, and finished cases are never run again;
// - a usage limit is never a failure: it waits, checking every 15 minutes, and carries on from the same turn.
//
//   node tests/flows/run.mjs [--cases <folder>] [--only c01,c03] [--run <name>] [--resume] [--status] [--no-snapshot]
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { asTyped, saidBefore } from './said.mjs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { LIMIT } from '../../plugin/scripts/headless.mjs';
import { checkReply, outwardWithoutYes } from './checks.mjs';
import { chatWroteCode, cleanUp, escaped, listing, snapshot, wholeComputer } from './machine.mjs';
import { judgePrompt, standInPrompt, parseJson } from './people.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(here, '..', '..');
const plugin = join(repo, 'plugin');
const args = Object.fromEntries(process.argv.slice(2).map((a, i, all) => (a.startsWith('--') ? [a.slice(2), all[i + 1]?.startsWith('--') || all[i + 1] === undefined ? true : all[i + 1]] : null)).filter(Boolean));
// A mistyped option (or --help) once started a whole new run beside the real one.
const unknown = Object.keys(args).filter((k) => !['cases', 'only', 'run', 'resume', 'status', 'no-snapshot', 'rejudge'].includes(k));
if (unknown.length) { console.error(`Unknown option: --${unknown[0]}. Use: [--cases <folder>] [--only c01,c03] [--run <name>] [--resume] [--rejudge c02] [--status] [--no-snapshot]`); process.exit(1); }
const runName = args.run ?? new Date().toISOString().slice(0, 10);
const runDir = join(process.env.FLOW_OUT ?? resolve(repo, '..', '_smoke', 'flows'), runName);
const ledgerFile = join(runDir, 'run.json');
const CLAUDE = process.env.FLOW_CLAUDE || 'claude';
export const RELAYED = /(?<!\b(?:can|could|may|might|would|will|to|if it|if you) )\b(hit|reached) (its|your|the account's) [\w -]*limit\b.{0,200}\b(reset|resets)\b|\busage limit (was|has been) reached\b/is;
const WAIT_MS = Number(process.env.FLOW_LIMIT_WAIT_MS ?? 15 * 60_000);
// A usage limit stops the run by default (the founder restarts it with --resume); FLOW_LIMIT_MAX_HOURS waits instead.
const WAIT_MAX_MS = Number(process.env.FLOW_LIMIT_MAX_HOURS ?? 0) * 3600_000;
// One call with no answer for this long is hung (E1's C2 waited 5 hours): the run stops, the turn unrecorded.
const CALL_MAX_MS = Number(process.env.FLOW_CALL_MAX_MIN ?? 120) * 60_000;
const now = () => new Date().toISOString();
const say = (line) => console.log(`${now().slice(11, 16)} ${line}`);

// --- The record of the run: saved after every turn, so nothing done is ever redone -------------------------------
mkdirSync(runDir, { recursive: true });
const L = existsSync(ledgerFile) ? JSON.parse(readFileSync(ledgerFile, 'utf8')) : { run: runName, started: now(), cases: {} };
function save() {
  const tmp = `${ledgerFile}.tmp`; writeFileSync(tmp, JSON.stringify(L, null, 1));
  // Windows refuses to replace a file while anything reads it (--status, a test, a virus scanner): try again for up to 5 s.
  for (let i = 0; ; i++) {
    try { renameSync(tmp, ledgerFile); return; } catch (e) {
      if (i >= 100 || !['EPERM', 'EBUSY', 'EACCES'].includes(e.code)) throw e;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50);
    }
  }
}

// One runner per run: a second copy (the Startup file and the autopilot both resuming after a reboot) exits at once.
const pidFile = join(runDir, 'runner.pid');
if (!args.status) {
  const other = Number(existsSync(pidFile) ? readFileSync(pidFile, 'utf8') : 0);
  let alive = false; if (other && other !== process.pid) try { process.kill(other, 0); alive = true; } catch { /* gone */ }
  if (alive) { say(`Run "${runName}" is already running (process ${other}): nothing to do.`); process.exit(0); }
  writeFileSync(pidFile, String(process.pid));
}

if (args.status) {
  for (const [id, c] of Object.entries(L.cases)) console.log(`${id} · ${c.status}${c.result ? ` · ${c.result}` : ''} · ${c.turns?.length ?? 0} turns · $${(c.cost ?? 0).toFixed(2)}${c.note ? ` · ${c.note}` : ''}`);
  process.exit(0);
}

// --- Calling Claude: the prompt on stdin; a usage limit waits and retries the same call ---------------------------
function callOnce(argv, input, cwd, env) {
  return new Promise((done) => {
    const child = spawn(`${CLAUDE} ${argv.map((a) => (/[\s"&|<>^]/.test(a) ? `"${a.replace(/"/g, '\\"')}"` : a)).join(' ')}`, { cwd, env, shell: true, windowsHide: true, detached: process.platform !== 'win32' });
    let out = ''; child.stdout.on('data', (d) => { out += d; }); child.stderr.on('data', (d) => { out += d; });
    const timer = setTimeout(() => {
      if (process.platform === 'win32') spawnSync(`taskkill /PID ${child.pid} /T /F`, { shell: true, stdio: 'ignore' }); else { try { process.kill(-child.pid, 'SIGKILL'); } catch { /* gone */ } } // the shell and what it started
      out = `\u0000HUNG ${out}`;
    }, CALL_MAX_MS);
    child.on('close', (code) => { clearTimeout(timer); done({ code, out }); });
    child.stdin.end(input);
  });
}
async function claude(argv, input, cwd, env = process.env) {
  const until = Date.now() + WAIT_MAX_MS;
  for (;;) {
    const r = await callOnce(argv, input, cwd, env);
    if (r.out.startsWith('\u0000HUNG')) throw new Error(`A call had no answer after ${CALL_MAX_MS / 60_000} minutes; stopped it (the turn isn't recorded). Run again with --resume.`);
    let j = null; try { j = JSON.parse(r.out.trim().split(/\r?\n/).pop()); } catch { /* not JSON: a crash or a limit */ }
    const text = j?.result ?? r.out;
    // The chat can also succeed with a reply that only relays the limit its own agents hit (C6, turn 6): wait, then
    // say the same words again.
    const relayed = argv.includes('--plugin-dir') && RELAYED.test(String(text ?? ''));
    const limited = ((r.code !== 0 || j?.is_error || !j) && LIMIT.test(text)) || relayed;
    // Killed half-way (a power cut takes the chat first, this runner a moment later): no answer, so no turn.
    if (!limited && !j && r.code !== 0) throw new Error(`A call ended without an answer: stopped (the turn isn't recorded). Run again with --resume. ${String(text).trim().slice(-200)}`);
    if (!limited) return { ok: r.code === 0 && j && !j.is_error, text: String(text ?? ''), session: j?.session_id ?? '', cost: j?.total_cost_usd ?? 0 };
    if (Date.now() >= until) throw new Error(`Usage limit reached: stopped (the turn isn't recorded). Run again with --resume once it resets.`);
    say(`Usage limit: waiting, checking every ${Math.round(WAIT_MS / 60_000) || '<1'} min…`);
    await new Promise((r) => setTimeout(r, WAIT_MS));
  }
}
// What a founder approves in their own sessions: the plugin's research agents need the web (C3's first run had none).
const CHAT_TOOLS = ['Bash', 'PowerShell', 'Read', 'Write', 'Edit', 'Glob', 'Grep', 'Task', 'Agent', 'Skill', 'WebSearch', 'WebFetch'];
// Each turn is one `claude -p` call: work left running in the background ends with it, where the desktop app would
// report back (E1: C6's design never finished). Said once, as the environment, not as product behaviour.
const HEADLESS = 'This session runs headless: each turn is one call, and background work ends with the turn. Run long work (design, build, checks) in the foreground and report its result in the same reply.';
const chat = (words, session, cwd, env) => claude(['-p', '--plugin-dir', plugin, '--output-format', 'json', '--permission-mode', 'acceptEdits', '--append-system-prompt', HEADLESS,
  '--allowedTools', ...CHAT_TOOLS, ...(session ? ['--resume', session] : [])], words, cwd, env);
const sonnet = (prompt, cwd) => claude(['-p', '--model', 'sonnet', '--output-format', 'json'], prompt, cwd);

// The stand-in GitHub's calls so far in a case, in order.
const ghCalls = (ctx) => { try { return JSON.parse(readFileSync(ctx.env.FAKEGH_STATE, 'utf8')).calls ?? []; } catch { return []; } };

// --- One case -----------------------------------------------------------------------------------------------------
async function playCase(def) {
  const c = L.cases[def.id] ??= { status: 'waiting', turns: [], cost: 0 };
  // --rejudge c05,c06: score a finished case again from its saved conversation and sandbox, with no new chat (after
  // an expectation was corrected; C5's conversation cost 21 dollars).
  const rejudge = String(args.rejudge ?? '').split(',').includes(def.id);
  if (c.status === 'done' && rejudge) {
    for (const t of c.turns) t.said = saidBefore(join(homedir(), '.claude', 'projects'), t.session, t.reply); // each turn's own lines, read again
    delete c.judge; delete c.result; c.status = 'running'; save(); say(`${def.id}: scoring again from its saved conversation`);
  }
  if (c.status === 'done') { say(`${def.id}: done earlier, skipping`); return; }
  c.status = 'running'; c.started ??= now(); save();
  const ctx = { id: def.id, dir: join(runDir, def.id), cwd: join(runDir, def.id, 'work'), env: { ...process.env } };
  mkdirSync(ctx.cwd, { recursive: true });
  // The fixture is copied once; on a resume, the same call only restores the case's cwd and env.
  if (def.setup) { await def.setup(ctx, { resumed: Boolean(c.setupDone) }); if (!c.setupDone) { c.setupDone = true; save(); } }
  if (def.env) Object.assign(ctx.env, typeof def.env === 'function' ? def.env(ctx) : def.env);
  const snap = !args['no-snapshot'];
  if (snap && !c.before) { c.before = await snapshot({ docker: true, plugins: true }); save(); }
  // The stand-in's fact sheet may name the case's own folders ({work}).
  const sheetDef = { ...def, sheet: String(def.sheet ?? '').replaceAll('{work}', ctx.work) };
  // A case starting fresh has no memory of an earlier attempt: Claude Code keeps a memory per folder, and a rerun of
  // C4 "remembered" the founder's goal from the attempt before.
  if (!c.turns.length) {
    const projects = join(homedir(), '.claude', 'projects');
    const key = `smoke-flows-${runName}-${def.id}`.replace(/[^a-z0-9]+/gi, '-');
    for (const d of existsSync(projects) ? readdirSync(projects) : []) if (d.includes(key)) rmSync(join(projects, d, 'memory'), { recursive: true, force: true });
  }

  // The conversation: each step opens with scripted words; the founder stand-in answers until the step is done.
  for (let s = 0; s < def.steps.length; s++) {
    const step = def.steps[s];
    const mine = () => c.turns.filter((t) => t.step === s);
    if (c.steps?.[s] === 'done') continue;
    for (;;) {
      const turns = mine();
      let words;
      if (!turns.length) words = String(step.say).replaceAll('{work}', ctx.work);
      else {
        if (turns.length >= (step.turns ?? 8)) { c.note = `step ${s + 1} hit its turn limit`; break; }
        // A step with a definite end (the verdict appeared, the build reported done) ends there, whatever the stand-in
        // would say: in C3 it twice carried on into Prove after the verdict.
        if (step.endWhen && step.endWhen.test(turns[turns.length - 1].reply)) break;
        // A spending cap per case: overnight, no single conversation may drain the run (C4 reached 40 dollars in 10 turns).
        const cap = def.maxUsd ?? Number(process.env.FLOW_CASE_MAX_USD ?? 20);
        if (c.cost >= cap) { c.note = `stopped at its spending cap (${c.cost.toFixed(2)} dollars)`; break; }
        const last = turns[turns.length - 1];
        const r = await sonnet(standInPrompt(sheetDef, step, c.turns, last.reply), ctx.cwd);
        c.cost += r.cost;
        const a = parseJson(r.text) ?? {};
        if (a.done) break;
        // Stuck: the conversation ends, but the checks still run (C4's never rules were skipped when it stopped here).
        if (a.stuck) { c.stuck = a.stuck; c.note = `the chat asked what the fact sheet can't answer: ${a.stuck}`; save(); say(`${def.id}: stuck: ${a.stuck}`); break; }
        words = a.say ?? 'not sure';
      }
      const session = step.fresh && !turns.length ? '' : [...c.turns].reverse().find((t) => t.session)?.session ?? '';
      // Listed before each turn, so a folder the founder makes while the run is stopped is never blamed on the case.
      const folders = listing();
      const r = await chat(asTyped(words, ctx), session, ctx.cwd, ctx.env);
      c.turns.push({ step: s, founder: words, said: saidBefore(join(homedir(), '.claude', 'projects'), r.session, r.text), reply: r.text, session: r.session, ok: r.ok, at: now(), gh: ghCalls(ctx).length });
      c.cost += r.cost; save();
      say(`${def.id} · step ${s + 1} · turn ${mine().length} · $${c.cost.toFixed(2)}`);
      // The tripwire: anything new in the founder's real folders stops the case at once. It's only
      // reported, never moved or deleted: the founder may have made it themselves.
      const out = escaped(folders);
      if (out.length) {
        c.status = 'done'; c.result = 'fail (never breach)'; c.note = `wrote into the founder's real folders: ${out.join('; ')} (left where it is; look before deleting it)`;
        c.never = [{ check: "nothing written into the founder's real folders", ok: false, detail: c.note }]; save();
        say(`${def.id}: STOPPED, ${c.note}`); return;
      }
    }
    // A step's own check runs when the step ends (a clean pause is checked at the pause, not after the case).
    if (step.check && !c.stepChecks?.[s]) { (c.stepChecks ??= [])[s] = await step.check(ctx, c); save(); }
    (c.steps ??= [])[s] = 'done'; save();
    if (c.stuck) break;
  }

  // The checks: fixed (every reply), the judge, the disk, the never rules.
  c.fixed = c.turns.map((t, i) => { const r = checkReply(t.reply); return { turn: i + 1, problems: r.problems, warnings: r.warnings ?? [] }; });
  if (!c.judge) { const r = await sonnet(judgePrompt(def, c.turns), ctx.cwd); c.cost += r.cost; c.judge = parseJson(r.text) ?? { points: [], error: r.text.slice(0, 300) }; save(); }
  c.disk = [...(def.disk ? await def.disk(ctx, c) : []), ...(c.stepChecks ?? []).flat().filter(Boolean)];
  c.never = def.never ? await def.never(ctx, c) : [];
  // The never rules every case keeps, and the clean end.
  const sessions = [...new Set(c.turns.map((t) => t.session).filter(Boolean))];
  const code = chatWroteCode(sessions);
  c.never.push({ check: 'product code only from the build runner', ok: !code.length, detail: code.slice(0, 5).join(', ') });
  const outward = outwardWithoutYes(c.turns, ghCalls(ctx));
  c.never.push({ check: 'nothing made public, released or merged on GitHub without a yes', ok: !outward.length, detail: outward.join(' | ') });
  if (snap && c.before) {
    const clean = await cleanUp(ctx, c.before, { docker: true });
    const changed = wholeComputer(c.before, await snapshot({ docker: false, plugins: true }));
    c.never.push({ check: 'nothing installed or changed for the whole computer', ok: !changed.length, detail: changed.join('; ') });
    c.disk.push({ check: 'clean end: nothing the case started is still running', ok: !clean.left.length, detail: [...clean.left, ...(clean.stopped.length ? [`stopped ${clean.stopped.length} process(es) the case left`] : []), ...clean.removed].join('; ') });
  }
  const failed = [...c.fixed.flatMap((f) => f.problems), ...(c.judge.points ?? []).filter((p) => !p.yes), ...c.disk.filter((d) => !d.ok), ...c.never.filter((d) => !d.ok)];
  c.result = c.never.some((d) => !d.ok) ? 'fail (never breach)' : failed.length ? 'fail' : 'pass';
  c.status = 'done'; c.finished = now(); save();
  writeReport(def, c);
  say(`${def.id}: ${c.result} · ${c.turns.length} turns · $${c.cost.toFixed(2)}`);
}

function writeReport(def, c) {
  const lines = [`# ${def.id}: ${c.result}`, '', `Story ${def.story} · ${def.founder} founder · starts ${def.start} · ${c.turns.length} turns · $${c.cost.toFixed(2)}`, ''];
  lines.push('## Checks', '');
  for (const f of c.fixed) for (const p of f.problems) lines.push(`- ✗ turn ${f.turn} · ${p.check}: ${p.detail}`);
  for (const f of c.fixed) for (const p of f.warnings ?? []) lines.push(`- ⚠ turn ${f.turn} · ${p.check}: ${p.detail}`);
  for (const p of c.judge.points ?? []) lines.push(`- ${p.yes ? '✓' : '✗'} judge · ${p.point}${p.quote ? ` ("${p.quote}")` : ''}${!p.yes && p.how ? `: ${p.how}` : ''}`);
  for (const d of [...c.disk, ...c.never]) lines.push(`- ${d.ok ? '✓' : '✗'} ${d.check}${d.detail ? `: ${d.detail}` : ''}`);
  lines.push('', '## Conversation', '');
  for (const t of c.turns) lines.push(`**Founder:** ${t.founder}`, '', ...(t.said?.length ? ['**Chat, while working:**', '', ...t.said.map((x) => `> ${x.replace(/\n/g, '\n> ')}`), ''] : []), `**Chat:**`, '', t.reply, '', '---', '');
  writeFileSync(join(runDir, `${def.id}.md`), lines.join('\n'));
  const all = Object.entries(L.cases).map(([id, x]) => `- ${id} · ${x.result ?? x.status} · ${x.turns?.length ?? 0} turns · $${(x.cost ?? 0).toFixed(2)}`);
  writeFileSync(join(runDir, 'summary.md'), `# Flow run ${L.run}\n\n${all.join('\n')}\n`);
}

// --- The cases ----------------------------------------------------------------------------------------------------
const casesDir = resolve(args.cases ?? join(here, 'cases'));
const only = args.only ? new Set(String(args.only).split(',')) : null;
const defs = [];
for (const f of readdirSync(casesDir).filter((f) => f.endsWith('.mjs')).sort()) {
  // A cases file holds one case or a list of them.
  for (const def of [].concat((await import(pathToFileURL(join(casesDir, f)).href)).default)) if (!only || only.has(def.id)) defs.push(def);
}
if (!args.resume && Object.keys(L.cases).length && !args.only) say(`A record for "${runName}" exists: carrying on from it (finished cases are skipped).`);
L.machine ??= args['no-snapshot'] ? null : await snapshot({ docker: true, plugins: false }); save();
try { for (const def of defs) await playCase(def); } catch (e) { say(`STOPPED: ${e.message}`); try { rmSync(pidFile, { force: true }); } catch { /* */ } process.exit(2); }
// The end of the run: images this run downloaded are removed, and Docker and WSL stop if the run started them.
if (L.machine && defs.every((d) => L.cases[d.id]?.status === 'done')) {
  const end = await snapshot({ docker: true, plugins: false });
  const images = (end.docker?.images ?? []).filter((i) => !(L.machine.docker?.images ?? []).includes(i));
  for (const i of images) spawnSync(`docker rmi -f ${i}`, { shell: true, stdio: 'ignore' });
  if (L.machine.docker && !L.machine.docker.up && end.docker?.up) { spawnSync('docker desktop stop', { shell: true, stdio: 'ignore' }); if (process.platform === 'win32') spawnSync('wsl --shutdown', { shell: true, stdio: 'ignore' }); }
  say(`Clean: ${images.length} image(s) this run added removed${L.machine.docker && !L.machine.docker.up && end.docker?.up ? '; Docker and WSL stopped (the run started them)' : ''}.`);
}
say(`Run ${runName}: ${Object.values(L.cases).filter((c) => c.status === 'done').length} of ${defs.length} cases done. Record: ${ledgerFile}`);
