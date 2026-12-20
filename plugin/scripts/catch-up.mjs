#!/usr/bin/env node
// Brings a product made by an older version up to today's template, for fixes that are safe to make by script.
// Each one checks before it changes anything, so running it twice changes nothing. Changes are committed on their own.
//   node catch-up.mjs [--dir .] [--no-commit]   → { fixed: ["…"], commit }
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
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

// 0.12: gitleaks-action failed on a product's first push (it asks for the commit before the first one), and before
// 0.11.0 on every pull request. The workflow as new products have it, unless the product added steps of its own.
edit('.github/workflows/gitleaks.yml', 'secret scan on GitHub: works on the first upload and on every pull request', (s) => {
  const uses = [...s.matchAll(/uses:\s*([^@\s]+)@/g)].map((m) => m[1]);
  if (!uses.includes('gitleaks/gitleaks-action') || uses.some((u) => !['gitleaks/gitleaks-action', 'actions/checkout'].includes(u)) || /^\s*-?\s*run:/m.test(s)) return s;
  return readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'templates', 'product', '.github', 'workflows', 'gitleaks.yml'), 'utf8').replace(/\r?\n/g, eol(s));
});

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
