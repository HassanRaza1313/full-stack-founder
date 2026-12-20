// A computer without Node.js (a new founder's): every script of the plugin needs it, the setup that installs it
// included, so the one check that says so can't be a Node script. Runs the real hook command from hooks.json.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { plugin } from './helpers.mjs';

const win = process.platform === 'win32';
// Claude Code runs hook commands in Git Bash on Windows, in sh elsewhere.
let gitDir = win ? dirname(spawnSync('where', ['git'], { encoding: 'utf8' }).stdout.split(/\r?\n/)[0]) : '';
while (win && !existsSync(join(gitDir, 'bin', 'bash.exe')) && dirname(gitDir) !== gitDir) gitDir = dirname(gitDir);
const shell = win ? join(gitDir, 'bin', 'bash.exe') : '/bin/sh';
const bare = win ? `${join(gitDir, 'usr', 'bin')};${join(process.env.SystemRoot, 'System32')}` : '/usr/bin:/bin';

function openSession(node) {
  const root = mkdtempSync(join(tmpdir(), 'no node ')); // a space in the path, like many home folders
  const bin = join(root, 'bin'); mkdirSync(bin);
  if (node) writeFileSync(join(bin, 'node'), `#!/bin/sh\necho ${node}\n`, { mode: 0o755 });
  const { hooks } = JSON.parse(readFileSync(join(plugin, 'hooks', 'hooks.json'), 'utf8'));
  const commands = hooks.SessionStart.flatMap((h) => h.hooks.map((x) => x.command)).filter((c) => !/^node /.test(c));
  return commands.map((c) => spawnSync(shell, ['-c', c], {
    encoding: 'utf8', env: { PATH: `${bin}${win ? ';' : ':'}${bare}`, CLAUDE_PLUGIN_ROOT: plugin.replaceAll('\\', '/'), HOME: root },
  })).map((r) => ({ code: r.status, out: r.stdout, err: r.stderr }));
}

test('no Node.js: opening a session tells Claude what is missing, how to install it here, and to reopen', () => {
  const [r] = openSession(null);
  assert.ok(r, 'a session-start check that is not itself a Node script');
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /Node\.js/);
  assert.match(r.out, /yes/i, 'nothing is installed without their yes');
  assert.match(r.out, win ? /winget install --id OpenJS\.NodeJS\.LTS/ : /nodejs\.org|brew install node|nvm/);
  assert.match(r.out, /close Claude Code and open it again/i);
});

test('an old Node.js counts as missing; a current one says nothing', () => {
  assert.match(openSession('v18.20.4')[0].out, /Node\.js/);
  for (const v of ['v22.0.0', 'v24.3.1']) assert.deepEqual(openSession(v)[0], { code: 0, out: '', err: '' }, v);
});

test('the guide and README name what the install needs before its first command', () => {
  const root = dirname(plugin);
  for (const f of ['GUIDE.md', 'README.md']) {
    const before = readFileSync(join(root, f), 'utf8').split('claude plugin marketplace add')[0];
    const start = f === 'README.md' ? before.slice(before.indexOf('## Getting started')) : before;
    for (const need of ['git --version', 'node --version']) assert.ok(start.includes(need), `${f}: ${need}`);
  }
});
