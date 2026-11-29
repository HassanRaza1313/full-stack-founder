#!/usr/bin/env node
// SubagentStop hook: records what each helper agent cost (turns, tokens, the largest turn, model) from its own log,
// one JSON line per agent, so every step is measured without anyone counting. In a git repo the line goes to
// .artifacts/agent-usage.jsonl (ignored by git); elsewhere to the plugin's state folder. Never blocks anything.
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { stateDir } from '../lib.mjs';

try {
  const input = JSON.parse(readFileSync(0, 'utf8') || '{}');
  const log = input.agent_transcript_path;
  if (!log || !existsSync(log)) process.exit(0);
  const seen = new Set(); let calls = 0; let tokens = 0; let maxTurn = 0; const models = {};
  for (const line of readFileSync(log, 'utf8').split('\n')) {
    if (!line) continue;
    let e; try { e = JSON.parse(line); } catch { continue; }
    const m = e.message;
    if (e.type !== 'assistant' || !m?.usage || seen.has(m.id)) continue;
    seen.add(m.id); calls++;
    const u = m.usage;
    const turn = (u.input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0);
    tokens += turn + (u.output_tokens ?? 0); maxTurn = Math.max(maxTurn, turn);
    if (m.model) models[m.model] = (models[m.model] ?? 0) + 1;
  }
  const cwd = input.cwd || process.cwd();
  const top = spawnSync('git', ['-C', cwd, 'rev-parse', '--show-toplevel'], { encoding: 'utf8' }).stdout?.trim();
  const dir = top ? join(top, '.artifacts') : stateDir;
  mkdirSync(dir, { recursive: true });
  const model = Object.entries(models).sort((a, b) => b[1] - a[1])[0]?.[0] ?? '';
  appendFileSync(join(dir, 'agent-usage.jsonl'), `${JSON.stringify({ at: new Date().toISOString(), agent: input.agent_type ?? '', id: input.agent_id ?? '', model, calls, tokens, maxTurn })}\n`);
} catch { /* measurement must never get in the way */ }
process.exit(0);
