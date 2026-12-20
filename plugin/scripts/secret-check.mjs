#!/usr/bin/env node
// PreToolUse hook: before a `git commit` or `git push` in a product repo, gitleaks checks what's going out for keys and
// passwords. Everywhere else it does nothing. Without gitleaks a commit goes through (it stays here), a push doesn't.
// Exit 2 blocks the command and tells Claude why; exit 0 lets it run.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { isAbsolute, join, resolve } from 'node:path';
import { productDir, refreshPath, run } from './lib.mjs';

let input = {};
try { input = JSON.parse(readFileSync(0, 'utf8') || '{}'); } catch { process.exit(0); }
const command = String(input.tool_input?.command ?? '');
// Cheap test first, so every other command in every other project costs nothing.
const kind = /\bgit\b[^;&|\n]*\bpush\b/.test(command) ? 'push' : /\bgit\b[^;&|\n]*\bcommit\b/.test(command) ? 'commit' : null;
if (!kind) process.exit(0);

const base = input.cwd || process.cwd();
const cd = command.match(/(?:^|&&|;)\s*cd\s+(?:\/d\s+)?("[^"]+"|'[^']+'|\S+)/i)?.[1];
const dashC = command.match(/\bgit\s+-C\s+("[^"]+"|'[^']+'|\S+)/)?.[1];
const pick = (p) => (p ? p.replace(/^["']|["']$/g, '') : null);
const target = pick(dashC) ?? pick(cd);
const dir = target ? (isAbsolute(target) ? target : resolve(base, target)) : base;
const git = (...a) => spawnSync('git', ['-C', dir, ...a], { encoding: 'utf8' });
const top = git('rev-parse', '--show-toplevel').stdout?.trim();
if (!top) process.exit(0);
// A product repo: its knowledge folder has services.json (in the repo, or in the workspace for adopted products).
if (!existsSync(join(productDir(top), 'services.json'))) process.exit(0);
refreshPath(); // installed during this session
if (run('gitleaks', ['version'], { capture: true, allowFail: true }).code !== 0) {
  if (kind === 'commit') process.exit(0); // it stays on this computer
  console.error('Stopped: gitleaks, which checks for passwords and keys before anything is uploaded, isn\'t installed, so nothing was pushed. Tell the user in plain words and offer to install it (requirements.json, "gitleaks"), then push again.');
  process.exit(2);
}

const report = join(top, '.artifacts', `gitleaks-${kind}.json`);
mkdirSync(join(top, '.artifacts'), { recursive: true });
const common = ['--no-banner', '--redact', '--exit-code', '3', '--report-format', 'json', '--report-path', report];
let args;
if (kind === 'commit') args = ['protect', '--staged', '--source', top, ...common];
else {
  // Only the commits that aren't on the remote yet; the whole history when there's no upstream.
  const upstream = git('rev-parse', '--abbrev-ref', '@{u}').status === 0;
  args = ['detect', '--source', top, ...(upstream ? ['--log-opts', '@{u}..HEAD'] : []), ...common];
}
// A staged commit made in the same command (`git add . && git commit`) isn't staged yet; the push check still covers it.
// run() quotes the paths: unquoted, a product in a folder with a space was never scanned (flow case C4).
const r = run('gitleaks', args, { capture: true, allowFail: true });
if (r.code === 3) {
  let found = [];
  try { found = JSON.parse(readFileSync(report, 'utf8')).map((f) => `${f.File}:${f.StartLine} (${f.RuleID})`); } catch {}
  console.error(`Stopped: gitleaks found what look like secrets in this ${kind}: ${found.slice(0, 5).join(', ') || 'see the report'}. `
    + `Move them to .env (ignored by git) and use the variable instead, then try again. Report: ${report}. `
    + 'If one is a false alarm (a test key, an example), add it to .gitleaksignore and say so to the user.');
  process.exit(2);
}
// A scan that fails to run lets a commit through (it stays on this computer), never a push.
if (r.code !== 0 && kind === 'push') {
  console.error(`Stopped: the secret scan couldn't run, so nothing was pushed. ${r.err.split(/\r?\n/).pop()}`);
  process.exit(2);
}
process.exit(0);
