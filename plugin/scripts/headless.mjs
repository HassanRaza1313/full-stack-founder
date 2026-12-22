// Starting the plugin's agents headless (claude -p), shared by the build runner and the verify runner. Each agent's
// definition (agents/<type>.md) gives its model, effort, tools and system prompt; the brief and task are the prompt.
// Every start is logged (cost, time, turns) to a JSONL file. An agent stopped by a usage limit did nothing: it runs
// again once the limit resets (every 15 minutes, for up to waitHours), so the step isn't counted as a failed try.
import { spawn, spawnSync } from 'node:child_process';
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

// "You've hit your 5-hour limit · resets 11:40am" (2026-12-15) didn't match the older wording below.
// Only Claude's own wording: an agent reporting on a product's rate limiting, quotas or resets isn't at a limit.
export const LIMIT = /(usage|rate|hour|daily|weekly|session|opus|sonnet)\s+limit (was )?reached|hit your [\w -]*limit\b|limit[^\n]{0,20}[·∙•]\s*resets|\bAPI Error:? (429|529)\b|\b(rate_limit|overloaded)_error\b|reached your [\w -]*limit\b|Request rejected \(429\)|out of (extra )?usage\b/i;
const now = () => new Date().toISOString();
const tail = (s, n = 8) => String(s ?? '').trim().split(/\r?\n/).slice(-n).join('\n');
const quote = (f) => `"${f}"`;
const sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const shAsync = (line, cwd, input) => new Promise((done) => {
  const ch = spawn(line, { cwd, shell: true, env: { ...process.env, NEXT_TELEMETRY_DISABLED: '1', CI: '1' } });
  let out = ''; let stdout = '';
  ch.stdout.on('data', (d) => { out += d; stdout += d; });
  ch.stderr.on('data', (d) => { out += d; });
  ch.on('error', (e) => { out += String(e); });
  ch.on('close', (code) => done({ code: code ?? 1, out, stdout }));
  ch.stdin.end(input);
});

/** @param {{ plugin: string, folder: string, cwd: string }} o  folder: where the log and prompts go */
export function headless({ plugin, folder, cwd }) {
  const claude = process.env.FOUNDER_CLAUDE || 'claude';
  const logFile = join(folder, 'agents.jsonl');
  const defs = {};
  const def = (type) => defs[type] ??= (() => {
    let text = ''; try { text = readFileSync(join(plugin, 'agents', `${type}.md`), 'utf8'); } catch { /* no definition */ }
    const [, head = '', body = text] = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/) ?? [];
    const field = (k) => head.match(new RegExp(`^${k}:\\s*(.+)$`, 'm'))?.[1]?.trim() ?? '';
    const prompt = join(folder, 'agents', `${type}.prompt.md`); mkdirSync(dirname(prompt), { recursive: true }); writeFileSync(prompt, body);
    return { model: field('model') || 'sonnet', effort: field('effort'), tools: field('tools'), prompt };
  })();

  /** One agent, to the end: { at, step, agent, model, ok, cost, seconds, turns, says }. */
  const start = async (item, step) => {
    const d = def(item.agent);
    const line = [claude, '-p', '--plugin-dir', quote(plugin), '--model', d.model, ...(d.effort ? ['--effort', d.effort] : []), '--append-system-prompt-file', quote(d.prompt),
      '--allowedTools', quote(d.tools), '--permission-mode', 'acceptEdits', '--output-format', 'json'].join(' ');
    const prompt = `Your brief is ${item.brief}: read it first and follow it. The plugin's folder (<plugin> in briefs) is ${plugin}: read it and run its scripts, but never change it. Work only in ${item.cwd ?? cwd} and the folders your task names. If the plugin itself seems wrong, say so in your reply.\n\nYour task: ${item.task}`;
    const t0 = Date.now();
    const r = await shAsync(line, item.cwd ?? cwd, prompt);
    let j = {}; try { j = JSON.parse(r.stdout.trim().split(/\r?\n/).pop()); } catch { /* not JSON: a crash or a limit */ }
    const entry = { at: now(), step, agent: item.agent, model: d.model, ok: r.code === 0 && !j.is_error, cost: j.total_cost_usd ?? 0,
      seconds: Math.round((j.duration_ms ?? Date.now() - t0) / 1000), turns: j.num_turns ?? 0, says: tail(j.result ?? r.out, 8) };
    mkdirSync(folder, { recursive: true }); appendFileSync(logFile, `${JSON.stringify(entry)}\n`);
    // Progress for whoever watches the run (the reply itself stays one JSON object on stdout).
    console.error(`${now().slice(11, 16)} ${step} · ${item.agent} (${d.model}) · ${entry.ok ? 'finished' : 'stopped'} · ${Math.round(entry.seconds / 6) / 10} min · ${entry.says.split(/\r?\n/)[0]?.slice(0, 100) ?? ''}`);
    return entry;
  };

  // The plugin's own folder is never the agents' to change. When it's a git checkout (a developer's copy), each step
  // is checked: new changes there stop the run, left as they are for a person to look at.
  const pluginState = () => { const r = spawnSync('git', ['-C', plugin, 'status', '--porcelain'], { encoding: 'utf8' }); return r.status === 0 ? r.stdout : null; };

  /** Several agents at once, waiting out usage limits. Returns their entries, or { error } when it can't go on. */
  const all = async (items, step, waitHours = 6) => {
    const before = pluginState();
    const r = await allInner(items, step, waitHours);
    const after = pluginState();
    // Only new changes count: a plugin that got cleaner (a person committed or undid their own edits) is no reason to stop.
    const changed = before !== null && after !== null ? after.split(/\r?\n/).filter((l) => l && !before.split(/\r?\n/).includes(l)).map((l) => l.slice(3)) : [];
    if (changed.length && !r.error) {
      return { ...r, error: `An agent in this step (${step}) changed the plugin's own files, which agents must not do: ${changed.join(', ')}. They're left as they are for you to look at. Your product's work is saved. Say "resume" once the plugin is as it should be.` };
    }
    return r;
  };
  const allInner = async (items, step, waitHours) => {
    const waitUntil = Date.now() + waitHours * 3600_000;
    const entries = new Array(items.length);
    let todo = items.map((it, n) => ({ it, n }));
    for (;;) {
      const done = await Promise.all(todo.map(({ it }) => start(it, step)));
      done.forEach((e, k) => { entries[todo[k].n] = e; });
      const limited = todo.filter((_, k) => !done[k].ok && LIMIT.test(done[k].says));
      if (!limited.length) {
        const crashed = entries.filter((e) => !e.ok && !e.turns);
        if (crashed.length === entries.length) return { entries, error: `The agents for this step (${step}) stopped before they could start. Your work is saved. Say "resume" later, and it continues from here. What they said:\n${crashed[0].says}` };
        return { entries };
      }
      if (Date.now() > waitUntil) return { entries, error: `Your Claude usage limit is still reached after ${waitHours} hours. Your work is saved. Say "resume" when the limit resets, and it continues from here.\n${tail(done.find((e) => LIMIT.test(e.says))?.says, 3)}` };
      appendFileSync(logFile, `${JSON.stringify({ at: now(), step, waiting: 'usage limit', agents: limited.length })}\n`);
      sleep(Number(process.env.FOUNDER_LIMIT_WAIT_MS ?? 15 * 60_000));
      todo = limited;
    }
  };

  /** How long each model worked so far, from the log (dollars stay in the log: founders never hear them); with `since` (an ISO time), only the agents that finished after it. */
  const spent = (since = '') => {
    const s = {};
    let text = ''; try { text = readFileSync(logFile, 'utf8'); } catch { /* nothing yet */ }
    for (const e of text.split(/\r?\n/).filter(Boolean).map((l) => JSON.parse(l)).filter((e) => e.model && (!since || e.at >= since))) {
      const m = s[e.model] ??= { agents: 0, minutes: 0 };
      m.agents += 1; m.minutes = Math.round((m.minutes + e.seconds / 60) * 10) / 10;
    }
    return s;
  };

  const available = () => spawnSync(`${claude} --version`, { shell: true }).status === 0;
  return { start, all, spent, available, claude, logFile };
}
