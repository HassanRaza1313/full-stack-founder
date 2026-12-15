// What the chat said during a turn before its final reply ("Running the full check now: about 12 minutes and $1.50"):
// a founder sees these lines as they come, but `claude -p` returns only the last one (E1, C2: the judge saw no
// time and cost, though the chat had said both). Read from Claude Code's own record of the session.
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
