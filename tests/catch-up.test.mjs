// catch-up.mjs brings a product made by an older version up to today's template, once, and commits only that.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { script } from './helpers.mjs';

test('catch-up.mjs: fixes an old secret scan and .gitignore, commits them, and changes nothing the second time', () => {
  const dir = mkdtempSync(join(tmpdir(), 'catchup-'));
  const put = (f, body) => { mkdirSync(dirname(join(dir, f)), { recursive: true }); writeFileSync(join(dir, f), body); };
  put('.github/workflows/gitleaks.yml', 'name: Secret scan\non:\n  pull_request:\n  push:\n    branches: [main]\n\npermissions:\n  contents: read\n\njobs:\n  gitleaks:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v4\n        with:\n          fetch-depth: 0\n      - uses: gitleaks/gitleaks-action@v2\n        env:\n          GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}\n');
  put('.gitignore', 'node_modules/\n');
  put('apps/web/playwright.config.ts', 'export default {};\n');
  const git = (...a) => execFileSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { cwd: dir, encoding: 'utf8' });
  git('init', '-q'); git('add', '-A'); git('commit', '-qm', 'old product');
  const run = () => JSON.parse(spawnSync('node', [script('catch-up.mjs'), '--dir', dir], { encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' } }).stdout);
  const first = run();
  assert.equal(first.fixed.length, 2, JSON.stringify(first));
  assert.match(readFileSync(join(dir, '.github/workflows/gitleaks.yml'), 'utf8'), /gitleaks\/gitleaks@sha256:/, 'the scan new products have');
  assert.match(readFileSync(join(dir, '.gitignore'), 'utf8'), /node_modules\/\ntest-results\/\nplaywright-report\/\n$/);
  assert.equal(git('status', '--porcelain'), '', 'committed');
  assert.deepEqual(run().fixed, []);
});
