#!/usr/bin/env node
// What a job uses, in the founder's own terms: the share of their plan's 5-hour limit, read from Claude Code's /usage
// (exact, free, about 4 seconds). A new job's share can't be known in advance, so it's never guessed: before a job, what
// is used now and what their own past jobs of the kind took; after it, what it took. All of it stays on this computer.
//   node usage.mjs                             → { known, percent, resets, week, say }
//   node usage.mjs start <job> [--dir .]       → the same, and notes where the job started
//   node usage.mjs end <job> [--dir .]         → { known, minutes, used, say }, kept for next time
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { readState, writeState } from './lib.mjs';

const FILE = 'usage.json';
const clock = (iso) => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

/** The plan's limits now, or { known: false } (pay-as-you-go, an older Claude Code, offline). */
export function readUsage() {
  const r = spawnSync(`${process.env.FOUNDER_CLAUDE || 'claude'} -p "/usage" --output-format stream-json --verbose --no-session-persistence --strict-mcp-config`,
    { shell: true, encoding: 'utf8', cwd: tmpdir(), timeout: 20_000, windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] });
  for (const line of String(r.stdout ?? '').split(/\r?\n/)) {
    if (!line.includes('"usage_report"')) continue;
    let limits; try { const j = JSON.parse(line); limits = (j.usage_report ?? j.message?.usage_report)?.rate_limits?.limits; } catch { continue; }
    const now = limits?.find((l) => l.kind === 'session');
    if (now) return { known: true, percent: Math.round(now.percent), resets: now.resets_at ?? '', week: Math.round(limits.find((l) => l.kind === 'weekly_all')?.percent ?? 0) };
  }
  return { known: false };
}
const sayNow = (u) => `You've used ${u.percent}% of your 5-hour limit so far${u.resets ? `, and it resets at ${clock(u.resets)}` : ''}.${u.week >= 80 ? ` You've also used ${u.week}% of your weekly limit.` : ''}`;
/** One line on what's used now, for a question that offers a job; '' when it can't be read. */
export const soFar = () => { const u = readUsage(); return u.known ? sayNow(u) : ''; };
const range = (ns) => { const [a, b] = [Math.min(...ns), Math.max(...ns)]; return a === b ? `${a}%` : `${a}–${b}%`; };

export function start(job, dir) {
  const u = readUsage();
  const s = { open: {}, done: [], ...readState(FILE) };
  s.open[`${job} ${resolve(dir)}`] = { at: Date.now(), percent: u.percent ?? null, resets: u.resets ?? '' };
  writeState(FILE, s);
  if (!u.known) return { known: false, say: '' };
  const past = s.done.filter((d) => d.job === job).slice(-5).map((d) => d.used);
  return { ...u, say: `${sayNow(u)}${past.length ? ` Your last ${past.length > 1 ? `${past.length} ${job}s` : job} used about ${range(past)} of it.` : ''}` };
}

/** Whether two readings are of the same 5-hour window; with no reset time in either, a percentage that didn't drop. */
export const sameWindow = (from, u) => u.percent >= from.percent
  && ((!from.resets && !u.resets) || Math.abs(Date.parse(u.resets) - Date.parse(from.resets)) < 600_000);

export function end(job, dir) {
  const s = { open: {}, done: [], ...readState(FILE) };
  const key = `${job} ${resolve(dir)}`; const from = s.open[key];
  if (!from) return { known: false, say: '' };
  const u = readUsage(); const minutes = Math.max(1, Math.round((Date.now() - from.at) / 60_000));
  delete s.open[key];
  const took = `This took ${minutes} minute${minutes === 1 ? '' : 's'}`;
  // Two windows can't be subtracted (a reset moves the end time by hours; the server may round it by seconds).
  const same = u.known && from.percent !== null && sameWindow(from, u);
  const used = same ? u.percent - from.percent : null;
  if (same) s.done = [...s.done, { job, used, minutes, at: new Date().toISOString() }].slice(-50);
  writeState(FILE, s);
  if (!u.known) return { known: false, minutes, say: `${took}.` };
  return { known: true, minutes, used, say: same
    ? `${took} and about ${used}% of your 5-hour limit (${u.percent}% used now). Other chats you ran meanwhile count in that.`
    : `${took}. Your 5-hour limit reset on the way, and ${u.percent}% of the new one is used.` };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [cmd, job] = process.argv.slice(2);
  const at = process.argv.indexOf('--dir'); const dir = at > 0 ? process.argv[at + 1] : '.';
  const u = cmd === 'start' ? start(job, dir) : cmd === 'end' ? end(job, dir) : readUsage();
  console.log(JSON.stringify(cmd ? u : { ...u, say: u.known ? sayNow(u) : '' }));
}
