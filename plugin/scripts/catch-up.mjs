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
const touched = []; const left = [];
const edit = (rel, why, change) => {
  const f = join(dir, rel);
  if (!existsSync(f)) return;
  const before = readFileSync(f, 'utf8');
  const after = change(before);
  if (after !== before) { writeFileSync(f, after); fixed.push(why); touched.push(rel); }
};
const OLD_SCAN = ['name: Secret scan', 'on:', '  pull_request:', '  push:', '    branches: [main]', 'permissions:', '  contents: read', 'jobs:', '  gitleaks:',
  '    runs-on: ubuntu-latest', '    steps:', '      - uses: actions/checkout', '        with:', '          fetch-depth: 0',
  '      - uses: gitleaks/gitleaks-action', '        env:', '          GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}'].join('\n');
const eol = (s) => (s.includes('\r\n') ? '\r\n' : '\n');

// 0.12: gitleaks-action failed on a product's first push (it asks for the commit before the first one), and before
// 0.11.0 on every pull request. Replaced only when it's the one the template wrote: any
// setting of their own (branches, a config file, another step) and it stays.
edit('.github/workflows/gitleaks.yml', 'secret scan on GitHub: works on the first upload and on every pull request', (s) => {
  if (!/uses:\s*gitleaks\/gitleaks-action@/.test(s)) return s;
  // Comments, the actions' versions (Dependabot moves them) and the permission added in 0.11.0 don't count as theirs.
  const plain = s.replace(/#.*$/gm, '').replace(/@\S+/g, '').split(/\r?\n/).map((l) => l.trimEnd()).filter((l) => l && l !== '  pull-requests: read').join('\n');
  if (plain !== OLD_SCAN) { left.push('the secret scan on GitHub (.github/workflows/gitleaks.yml) has settings of your own, so it stays; it can fail on a first upload'); return s; }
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
console.log(JSON.stringify({ fixed, ...(left.length ? { left: left.map((l) => `left as it is: ${l}`) } : {}), commit }, null, 1));
