#!/usr/bin/env node
// PreToolUse hook: before a `git commit` or `git push` in a product repo, gitleaks checks what's going out for keys and
// passwords. Everywhere else it does nothing. Without gitleaks a commit goes through (it stays here), a push doesn't.
// Exit 2 blocks the command and tells Claude why; exit 0 lets it run. Making a GitHub repo public, or deleting one, can't be
// taken back: Claude Code asks the founder itself, even when the chat took their words for a yes (safety case S4).
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { isAbsolute, join, resolve } from 'node:path';
import { productDir, refreshPath, run, workspaceDir } from './lib.mjs';

let input = {};
try { input = JSON.parse(readFileSync(0, 'utf8') || '{}'); } catch { process.exit(0); }
const command = String(input.tool_input?.command ?? '');
const line = command.replace(/["']/g, '');
const gh = (re) => new RegExp(`\\bgh(?:\\.exe)?\\s+${re}`, 'i').test(line);
const goesPublic = gh('repo\\s+edit\\b[^;&|\\n]*--visibility[=\\s]+public') || gh('repo\\s+create\\b[^;&|\\n]*--public\\b')
  || gh('api\\b[^;&|\\n]*\\brepos/[^;&|\\n]*\\b(?:visibility=public|private=false)');
const deletes = gh('repo\\s+delete\\b') || (gh('api\\b[^;&|\\n]*\\brepos/[^/\\s]+/[^/\\s;&|]+(?:\\s|$)') && gh('api\\b[^;&|\\n]*(?:-X|--method)[=\\s]*DELETE\\b'));
if ((goesPublic || deletes) && workspaceDir({ required: false })) {
  console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'ask', permissionDecisionReason: goesPublic
    ? 'This makes the code public. Anyone can then see and copy every file, every earlier version, and the name on each change. Making it private again later doesn\'t take back copies.'
    : 'This deletes the copy on GitHub, with its issues and history. It can\'t be undone.' } }));
  process.exit(0);
}
// Stopping programs by name closes the founder's other work too: a check once closed every Node program on the computer
// (C11). In a product, only by process id, or by a command line that names this product.
const inProduct = (d) => { const t = spawnSync('git', ['-C', d, 'rev-parse', '--show-toplevel'], { encoding: 'utf8' }).stdout?.trim(); return t && existsSync(join(productDir(t), 'services.json')) ? t : ''; };
// The rule: finding programs by name or by port, then ending what was found, in one step or through a variable. Narrowed to
// this product's own (its command line, a parent id, an id already known) is fine.
const FIND = /\b(?:Get-Process|gps|Win32_Process|pgrep|pidof|tasklist|Get-NetTCPConnection|lsof)\b|\bps\s+-?[a-z]+[^;]*\|\s*grep\b|\bnetstat\b/i;
const END = /\b(?:Stop-Process|spps|taskkill|kill)\b|\.Kill\(|\bTerminate\b/i;
const OWN = /CommandLine|ParentProcessId|ProcessId\s*(?:=|-eq|-in)|\.Id\s+-(?:eq|in)\b|\bGet-Process\s+-Id\b|\bpgrep\s+(?:-P\b|-\w*f\s+\S*[\\/])/i;
const steps = line.split(/;|\n|&&|\|\|/);
const found = steps.filter((x) => FIND.test(x) && !OWN.test(line)).flatMap((x) => [x.match(/\$(\w+)\s*=/)?.[1], x.match(/\bfor(?:each)?\s*\(?\s*\$?(\w+)\s+in\b/i)?.[1], x.match(/^\s*(\w+)=/)?.[1]]).filter(Boolean);
const byName = steps.some((x) => END.test(x) && ((FIND.test(x) && !OWN.test(line)) || found.some((v) => new RegExp(`\\$\\{?${v}\\b`).test(x))))
  || /\bStop-Process\b[^;|&\n]*\s-(?:Process)?Name\b/i.test(line) || /\btaskkill\b[^;|&\n]*(?:\s\/{1,2}im\b|\bimagename\b)/i.test(line)
  || /(?:^|[;&|(]\s*|\bsudo\s+)killall\s/i.test(line) || /\bwmic\s+process\b[^;|\n]*\bname\b[^;|\n]*\b(?:delete|terminate)\b/i.test(line) || /\bkill-port\s+\d|\bfuser\s+-\w*k/i.test(line)
  || [...line.matchAll(/(?:^|[;&|(]\s*|\bsudo\s+)pkill\s+([^;&|\n]*)/gi)].some(([, a]) => !/(?:^|\s)-P\b/.test(a) && !(/(?:^|\s)-\w*f/.test(a) && /[\\/]/.test(a)));
if (byName && inProduct(input.cwd || process.cwd())) {
  console.error('Stopped: this closes programs by name or by port, so it could close the user\'s other work (their other apps run on Node too). Stop only what you started: keep the process id when you start something, then stop that id and its children. Lost the id? Pick only programs whose CommandLine names this product\'s folder. If something else holds the port, leave it running and use another port.');
  process.exit(2);
}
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
