#!/usr/bin/env node
// SessionStart hook: in a product repo, hands the session the product's stage, next step and open items from
// STATE.md (about 300 tokens), so the chat doesn't spend turns reading state files. Silent anywhere else.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { productDir } from '../lib.mjs';

let input = {};
try { input = JSON.parse(readFileSync(0, 'utf8') || '{}'); } catch { /* no input: use the current folder */ }
const cwd = input.cwd || process.cwd();
const top = spawnSync('git', ['-C', cwd, 'rev-parse', '--show-toplevel'], { encoding: 'utf8' }).stdout?.trim();
if (!top) process.exit(0);
const knowledge = productDir(top);
const state = join(knowledge, 'STATE.md');
if (!existsSync(state) || !existsSync(join(knowledge, 'services.json'))) process.exit(0);

const lines = readFileSync(state, 'utf8').split(/\r?\n/);
const header = lines.slice(0, Math.max(0, lines.findIndex((l) => !l.trim() || l.startsWith('#')))).filter((l) => /^(stage|gate|next|deploy-ready|human steps pending|health):/.test(l));
const left = lines.findIndex((l) => /^## Where I left off/.test(l));
const where = left >= 0 ? lines.slice(left + 1).filter((l) => l.startsWith('- ')).slice(0, 4) : [];
const text = [`This product's state (from ${state.replace(/\\/g, '/')}; already read for you):`, ...header, ...where].join('\n').slice(0, 1400);
console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: text } }));
