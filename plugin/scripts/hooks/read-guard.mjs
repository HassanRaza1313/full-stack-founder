#!/usr/bin/env node
// PreToolUse hook for Read in product repos: refuses files that would fill the context for nothing (installed
// packages, build output, raw logs and scanner reports, anything over 300 KB) and says what to use instead.
// Images under 2 MB are allowed: screenshots are meant to be looked at. Silent outside product repos.
import { existsSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { productDir } from '../lib.mjs';

let input = {};
try { input = JSON.parse(readFileSync(0, 'utf8') || '{}'); } catch { process.exit(0); }
const given = input.tool_input?.file_path;
if (!given || !existsSync(given)) process.exit(0);
// Real paths on both sides: temp folders have two spellings on macOS (/var, /private/var) and Windows (short names).
const file = realpathSync.native(given);
const deny = (reason) => { console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: reason } })); process.exit(0); };

// The plugin's own scripts are run, not read: hand back their usage (the comment at the top) instead of the source.
// A partial read (offset or limit) still goes through, for anyone working on the plugin itself.
const pluginScripts = realpathSync.native(join(dirname(fileURLToPath(import.meta.url)), '..'));
const partialRead = input.tool_input?.offset !== undefined || input.tool_input?.limit !== undefined;
if (!partialRead && /\.mjs$/.test(file) && dirname(file) === pluginScripts) {
  const usage = readFileSync(file, 'utf8').split(/\r?\n/).filter((l) => l.startsWith('//')).slice(0, 12).map((l) => l.replace(/^\/\/ ?/, '')).join('\n');
  deny(`Run this script rather than reading its source. Its usage:\n${usage}`);
}

const found = spawnSync('git', ['-C', dirname(file), 'rev-parse', '--show-toplevel'], { encoding: 'utf8' }).stdout?.trim();
const top = found && realpathSync.native(found);
if (!top || !existsSync(join(productDir(top), 'services.json'))) process.exit(0);

const rel = relative(top, file).replace(/\\/g, '/');
const size = statSync(file).size;
const image = /\.(png|jpe?g|webp|gif)$/i.test(file);
// A partial read (offset or limit) is already lean, so only whole-file reads are checked for size.
const partial = input.tool_input?.offset !== undefined || input.tool_input?.limit !== undefined;
let why = '';
if (/(^|\/)(node_modules|\.next|\.turbo|dist|coverage|\.venv|__pycache__)\//.test(rel)) why = `${rel} is generated or installed code, not the product's own`;
else if (/^\.artifacts\/.*\.(json|log|txt|html)$/i.test(rel) && size > 100_000 && !partial) why = `${rel} is raw tool output (${Math.round(size / 1024)} KB): its summary is in the step's report`;
else if (!image && size > 300_000 && !partial) why = `${rel} is ${Math.round(size / 1024)} KB`;
else if (image && size > 2_000_000) why = `${rel} is a ${Math.round(size / 1024 / 1024)} MB image`;
if (!why) process.exit(0);
console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny',
  permissionDecisionReason: `${why}. Search it with Grep, read a part with offset and limit, or use the step's script summary instead.` } }));
