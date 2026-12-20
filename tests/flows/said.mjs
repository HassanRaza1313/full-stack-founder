// What the chat said during a turn before its final reply ("Running the full check now: about 12 minutes and $1.50"):
// a founder sees these lines as they come, but `claude -p` returns only the last one (E1, C2: the judge saw no
// time and cost, though the chat had said both). Read from Claude Code's own record of the session.
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/** The main chat's texts in the session's last turn, minus the final reply. [] when the record isn't there. */
export function saidBefore(projectsDir, session, finalText = '') {
  if (!session || !existsSync(projectsDir)) return [];
  const dir = readdirSync(projectsDir).find((d) => existsSync(join(projectsDir, d, `${session}.jsonl`)));
  if (!dir) return [];
  const entries = readFileSync(join(projectsDir, dir, `${session}.jsonl`), 'utf8').split(/\r?\n/).filter(Boolean)
    .map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean).filter((e) => !e.isSidechain);
  // The turn starts at the founder's words: the last user entry whose content is text, not a tool result.
  const isPrompt = (e) => e.type === 'user' && (typeof e.message?.content === 'string' || (e.message?.content ?? []).some((c) => c.type === 'text'));
  let start = -1; entries.forEach((e, i) => { if (isPrompt(e)) start = i; });
  const texts = entries.slice(start + 1).filter((e) => e.type === 'assistant')
    .flatMap((e) => (e.message?.content ?? []).filter((c) => c.type === 'text').map((c) => c.text.trim())).filter(Boolean);
  if (texts.length && texts.at(-1) === String(finalText).trim()) texts.pop();
  return texts;
}

// `! gh auth login --web` typed in the app runs on the founder's computer, and the chat sees its output. `claude -p`
// passes it on as plain words (E1, C4: the chat could only ask for a separate window). Run here, against the case's
// stand-in GitHub only: any other `!` command stays as words.
export function asTyped(words, ctx) {
  const cmd = String(words).match(/^\s*!\s*(gh auth (?:login|setup-git|status)\b[\w\s./:=-]*)$/)?.[1]?.trim();
  if (!cmd || !ctx.env.FAKEGH_STATE) return words;
  const r = spawnSync(cmd, { cwd: ctx.cwd, env: ctx.env, shell: true, encoding: 'utf8', timeout: 60_000, windowsHide: true });
  return `<bash-input>${cmd}</bash-input>\n<bash-stdout>${r.stdout ?? ''}</bash-stdout><bash-stderr>${r.stderr ?? ''}</bash-stderr>\n\ndone`;
}
