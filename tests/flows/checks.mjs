// Flow tests: the fixed checks on every reply a founder reads (flow-tests/cases.md, "the shared checks"). Pure
// functions, no model: the judge (judge.mjs) scores what these can't (whether it chose the right next step).
import { check as voice } from '../../plugin/scripts/voice.mjs';

// The 7 commands in the / menu (journey.md): any other /founder: command must never be told to a founder.
export const MENU = new Set(['ceo', 'check', 'prove', 'build', 'ask', 'pause', 'resume']);

const strip = (t) => String(t)
  .replace(/```[\s\S]*?```/g, ' ')                       // code blocks
  .replace(/`[^`]*`/g, 'X')                               // code spans
  .replace(/"[^"\n]*"|“[^”\n]*”/g, 'Q');                  // quoted words ("not sure" is fine; "is it worth it?")
const blocks = (t) => String(t).split(/\r?\n\s*\r?\n/).map((b) => b.trim()).filter(Boolean);
const questionsIn = (t) => (strip(t).match(/\?(?=[\s*_)]|$)/g) ?? []).length;
const LIST = /^\s*(?:\d+[.)]|[-*•])\s+\S/;
const CHOICE_LEAD = /\b(pick|choose|options?|you can|which|either)\b/i;
const RECOMMENDS = /\brecommend|\bI'd (go|pick|suggest|start)|\(recommended\)|\bbest fit\b|\bmy pick\b|➡️/i;
// A path on this computer or in a repo: a drive path, or folder/file.ext.
const PATH = /[A-Za-z]:[\\/][^\s`'")]+|(?:^|[\s(`'"])(?:\.{0,2}\/)?[\w.-]+\/[\w./-]*\.\w{1,6}\b/;

/** Every fixed check on one reply: { problems: [{ check, detail }] }. */
export function checkReply(reply) {
  const text = String(reply ?? '');
  const problems = [];
  const add = (check, detail) => problems.push({ check, detail });

  // One question at a time, at the end.
  const qs = questionsIn(text);
  if (qs > 1) add('one-question', `${qs} questions`);
  const parts = blocks(text);
  if (qs >= 1 && parts.length && questionsIn(parts[parts.length - 1]) === 0) add('question-at-end', 'the question is not in the last paragraph');

  // At most 3 options, a recommendation first: a list counts as options when it's offered as a choice.
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    if (!LIST.test(lines[i]) || (i > 0 && LIST.test(lines[i - 1]))) continue;
    let n = 0; while (i + n < lines.length && LIST.test(lines[i + n])) n++;
    const before = lines.slice(Math.max(0, i - 2), i).join(' ');
    const after = lines.slice(i + n, i + n + 3).join(' ');
    const offered = CHOICE_LEAD.test(before) || questionsIn(after) > 0;
    if (!offered || n < 2) continue;
    if (n > 3) add('max-3-options', `${n} options offered`);
    if (!RECOMMENDS.test(text)) add('recommendation', `${n} options and no recommendation`);
  }

  // Only the 7 menu commands, ever.
  for (const m of text.matchAll(/\/founder:([a-z-]+)/g)) if (!MENU.has(m[1])) add('menu-commands', `/founder:${m[1]}`);

  // No file paths mid-conversation: only on the closing line.
  const body = lines.filter((l) => l.trim());
  body.slice(0, -1).forEach((l) => { const m = l.match(PATH); if (m) add('paths', m[0].trim()); });

  // The writing standard (voice.mjs).
  for (const p of voice(text, 'reply')) add('voice', `${p.problem}: ${p.sentence.slice(0, 80)}`);

  return { problems };
}
