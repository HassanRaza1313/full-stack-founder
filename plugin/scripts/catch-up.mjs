#!/usr/bin/env node
// Brings a product made by an older version up to today's template, for fixes that are safe to make by script.
// Each one checks before it changes anything, so running it twice changes nothing. Changes are committed on their own.
//   node catch-up.mjs [--dir .] [--no-commit]   → { fixed: ["…"], commit }
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from './lib.mjs';

const args = parseArgs();
const dir = resolve(args.dir ?? '.');
const fixed = [];
const touched = [];
const edit = (rel, why, change) => {
  const f = join(dir, rel);
  if (!existsSync(f)) return;
  const before = readFileSync(f, 'utf8');
  const after = change(before);
  if (after !== before) { writeFileSync(f, after); fixed.push(why); touched.push(rel); }
};
const eol = (s) => (s.includes('\r\n') ? '\r\n' : '\n');

// 0.11.0: gitleaks-action needs to list a pull request's commits, or the secret scan fails on every pull request.
edit('.github/workflows/gitleaks.yml', 'secret scan: allowed to read pull requests (it failed on every one)', (s) =>
  /gitleaks-action/.test(s) && !/pull-requests:\s*read/.test(s)
    ? s.replace(/(permissions:\s*\r?\n(\s+)contents:\s*read)/, `$1${eol(s)}$2pull-requests: read`)
    : s);

// 0.11.0: browser test output stays out of git.
edit('.gitignore', 'git ignores browser test output', (s) => {
  const missing = ['test-results/', 'playwright-report/'].filter((p) => !s.split(/\r?\n/).includes(p));
  return missing.length && existsSync(join(dir, 'apps', 'web', 'playwright.config.ts')) ? `${s.replace(/\s*$/, eol(s))}${missing.join(eol(s))}${eol(s)}` : s;
});

let commit = '';
if (touched.length && !args['no-commit']) {
  const git = (...a) => spawnSync('git', a, { cwd: dir, encoding: 'utf8' });
  git('add', '--', ...touched);
  const r = git('commit', '-q', '-m', `Founder catch-up: ${fixed.join('; ')}`, '--', ...touched);
  commit = r.status === 0 ? git('rev-parse', '--short', 'HEAD').stdout.trim() : `not committed: ${(r.stderr || r.stdout).trim().split('\n')[0]}`;
}
console.log(JSON.stringify({ fixed, commit }, null, 1));
