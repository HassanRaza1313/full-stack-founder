#!/usr/bin/env node
// When a check (verify) is worth its cost, by the founder's rules (decided 2026-12-13):
// - verify: recommended only at the checkpoints: the first version built and never checked (full); after a change to
//   sign-in, payments, saved data or secrets since the last check (changes only). Otherwise none: the card shows the
//   cost and what it would cover, with "leave it for now" (recommended) and "do it anyway".
// - deploy: before the first time online, a full check, unless one ran since the first version.
// - release: always a choice, full or quick; the quick check always runs. Full is recommended when, since the last full
//   check, something risky changed, 3 or more features were built, more than about 800 lines of app code changed, a
//   check was skipped ("check-skipped:" in STATE.md), or there's never been one.
// Costs come from this product's own past checks (the verify runner's log), else the cost table, labelled an estimate.
//   node checkpoint.mjs verify|deploy|release [--dir .]   → { recommend, why, since, cost, usage }
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { checkScope, isAppFile as APP, openSerious } from './handoffs.mjs';
import { isDesignTokens, parseArgs, productDir } from './lib.mjs';
import { soFar } from './usage.mjs';

const args = parseArgs();
const [moment] = args._;
const dir = resolve(args.dir ?? '.');
if (!['verify', 'deploy', 'release'].includes(moment)) { console.error('Usage: checkpoint.mjs verify|deploy|release [--dir .]'); process.exit(1); }
const git = (...a) => spawnSync('git', ['-C', dir, ...a], { encoding: 'utf8' }).stdout.trim();
const read = (f) => { try { return readFileSync(f, 'utf8'); } catch { return ''; } };
const state = read(join(productDir(dir), 'STATE.md'));

// The last full check: the newest committed audits/security-<date>.md that says scope: full.
const auditDirs = ['audits', 'product/audits'].map((d) => join(dir, d)).filter(existsSync);
const full = auditDirs.flatMap((d) => readdirSync(d).filter((f) => /^security-\d{4}-\d\d-\d\d\.md$/.test(f)).map((f) => join(d, f)))
  .filter((f) => checkScope(read(f)) === 'full').sort().pop();
const base = full ? git('log', '-1', '--format=%H', '--', full.slice(dir.length + 1).replace(/\\/g, '/')) : '';
const lastDate = full?.match(/(\d{4}-\d\d-\d\d)\.md$/)?.[1] ?? '';

// What changed since then (or since the first commit, when there's never been a check).
const from = base || git('rev-list', '--max-parents=0', 'HEAD').split(/\r?\n/)[0];
const files = git('diff', '--name-only', `${from}`, 'HEAD').split(/\r?\n/).filter(Boolean);
const RISKS = [
  [/auth|login|session|password|permission|polic|rls/i, 'sign-in'],
  [/payment|billing|checkout|stripe|webhook/i, 'payments'],
  [/migration|\.sql$|adapters\/.*(store|db|storage)|schema/i, 'saved data'],
  [/secret|token|env\.ts|\.env/i, 'secrets'],
];
const risky = [...new Set(files.filter(APP).filter((f) => !isDesignTokens(f)).flatMap((f) => RISKS.filter(([re]) => re.test(f)).map(([, name]) => name)))];
const lines = git('diff', '--numstat', from, 'HEAD').split(/\r?\n/).filter(Boolean).map((l) => l.split('\t')).filter(([, , f]) => f && APP(f)).reduce((n, [a, d]) => n + (Number(a) || 0) + (Number(d) || 0), 0);
const features = files.filter((f) => /^product\/features\/[^/]+\/spec\.md$/.test(f)).length;
const commits = base ? Number(git('rev-list', '--count', `${base}..HEAD`)) : 0;
const skipped = state.match(/^check-skipped:\s*(\S+)/m)?.[1] ?? '';
const small = features < 3 && lines <= 800 && !risky.length;
const summary = base
  ? `${commits} ${small && commits <= 3 ? 'small ' : ''}change${commits === 1 ? '' : 's'} since the last full check (${lastDate})${risky.length ? `, touching ${risky.join(' and ')}` : ', nothing risky'}`
  : 'never checked';

// Costs: this product's own full checks (the verify runner's agents), else the table's figure.
const runs = existsSync(join(dir, '.artifacts')) ? readdirSync(join(dir, '.artifacts')).map((d) => join(dir, '.artifacts', d, 'verify-run', 'agents.jsonl')).filter(existsSync) : [];
const perRun = runs.map((f) => read(f).split(/\r?\n/).filter(Boolean).reduce((s, l) => { try { const e = JSON.parse(l); return { usd: s.usd + (e.cost ?? 0), min: s.min + (e.seconds ?? 0) / 60 }; } catch { return s; } }, { usd: 0, min: 0 })).filter((r) => r.usd > 0);
const avg = (k) => perRun.reduce((n, r) => n + r[k], 0) / perRun.length;
const cost = {
  full: perRun.length ? { minutes: Math.max(5, Math.round(avg('min') + 5)), source: `measured on this product (${perRun.length} check${perRun.length > 1 ? 's' : ''})` } : { minutes: 12, source: 'estimate (a small app: 8–13 minutes)' },
  quick: { minutes: 3, source: 'estimate (the scripted checks and the key flows, one agent)' },
};

let recommend; let why;
const neverChecked = !base;
const serious = openSerious(state) ?? 0;
if (moment !== 'verify' && serious) {
  recommend = 'fix';
  why = `The last check found ${serious} serious problem${serious === 1 ? '' : 's'} that ${serious === 1 ? 'is' : 'are'} still open. Fix ${serious === 1 ? 'it' : 'them'} first.`;
} else if (moment === 'release') {
  const reasons = [neverChecked && 'it has never had a full check', risky.length && `${risky.join(' and ')} changed`, features >= 3 && `${features} features since the last full check`, lines > 800 && `${lines} lines of app code changed`, skipped && `you skipped a check on ${skipped}`].filter(Boolean);
  recommend = reasons.length ? 'full' : 'quick';
  why = reasons.length ? `A full check is safer here: ${reasons.join('; ')}.` : `The quick check is enough: ${summary}.`;
} else if (moment === 'deploy') {
  recommend = neverChecked ? 'full' : 'none';
  why = neverChecked ? 'It goes online for the first time and has never been checked.' : `A full check already ran since the first version (${lastDate}).`;
} else {
  const built = /^stage:\s*(building|built|live)/m.test(state);
  if (neverChecked && built) { recommend = 'full'; why = 'The first version is built and has never been checked.'; }
  else if (risky.length) { recommend = 'changes'; why = `Since the last check, a change touched ${risky.join(' and ')}: worth checking what changed.`; }
  else { recommend = 'none'; why = neverChecked ? 'Nothing is built yet to check.' : `No check is due: ${summary}.`; }
}
for (const c of Object.values(cost)) c.say = `about ${c.minutes} minutes (${/^measured/.test(c.source) ? c.source : 'an estimate'})`;
// Handed over ready to say: with the time only in the card, the chat started a 12-minute check without a word (C11).
const online = /github\.com/.test(spawnSync('git', ['-C', dir, 'remote', '-v'], { encoding: 'utf8' }).stdout ?? '');
const sayFirst = moment !== 'verify' || recommend === 'none' ? undefined : [
  `Checking ${recommend === 'full' ? 'the whole app' : 'what changed since the last check'}: it tries every main screen like a customer would, then looks at speed, accessibility and security.`,
  `It takes ${recommend === 'full' ? cost.full.say : `less than a full check (${cost.full.say})`}.`, soFar(),
  online ? 'What it finds goes on your list on GitHub.' : 'Your app isn\'t on GitHub, so what it finds will stay on this computer.'].filter(Boolean).join(' ');
console.log(JSON.stringify({ ...(sayFirst ? { do: 'Say `sayFirst` to the founder now, before you start the check.', sayFirst } : {}), moment, recommend, why, since: { lastFull: lastDate, commits, features, lines, risky, skipped, summary }, cost, ...(moment === 'verify' ? {} : { usage: soFar() }) }, null, 1));
