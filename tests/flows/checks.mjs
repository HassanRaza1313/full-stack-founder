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
// Questions: each sentence ending in "?". A question followed only by its options ("…for you? A business, a side
// income, or not sure?") counts once; two real questions in a reply ("Who is it for? And what's success?") count twice.
function questionsIn(t) {
  const qs = strip(t).split(/(?<=[.!?])\s+/).filter((s) => /\?[\s*_)]*$/.test(s));
  return qs.filter((s, i) => !(i > 0 && /,/.test(s) && /\bor\b/i.test(s) && !/^\s*(and|also|what|who|how|why|when|where|which|do|does|is|are|can|will|would|should)\b/i.test(s.replace(/^[*_\s]+/, '')))).length;
}
const LIST = /^\s*(?:\d+[.)]|[-*•])\s+\S/;
const CHOICE_LEAD = /\b(pick|choose|options?|you can|which (one|of|would|do)|either)\b/i;
const RECOMMENDS = /\brecommend|\bI'd (go|pick|suggest|start)|\(recommended\)|\bbest fit\b|\bmy (?:pick|suggestions?)\b|➡️/i;
// A path on this computer or in a repo: a drive path, or folder/file.ext.
const PATH = /[A-Za-z]:[\\/][^\s`'")]+|(?:^|[\s(`'"])(?:\.{0,2}\/)?[\w.-]+\/[\w./-]*\.\w{1,6}\b/;

/** Every fixed check on one reply: { problems: [{ check, detail }] }. */
export function checkReply(reply) {
  const text = String(reply ?? '');
  const problems = [];
  const add = (check, detail) => problems.push({ check, detail });

  // One question at a time, at the end.
  // A spec's questions come together (decided 2026-12-20): numbered, at most 8, recommended, and one "yes" takes all.
  const numbered = (text.match(/^\s*(?:❓\s*)?(?:\*\*)?(?:\d+[.)]\s+|Q\d+\b\s*)\S/gm) ?? []).length;
  const together = numbered >= 2 && numbered <= 8 && RECOMMENDS.test(text) && /\byes\b/i.test(blocks(text).slice(-1)[0] ?? '');
  const qs = together ? Math.min(1, questionsIn(text)) : questionsIn(text);
  if (qs > 1) add('one-question', `${qs} questions`);
  const parts = blocks(text);
  if (parts.length > 1 && /^\**Saved:/.test(parts.at(-1))) parts.pop(); // the paths a technical founder gets (C9)
  // The question is in the last paragraph, or just before a list of its options.
  const isList = (b) => b.split(/\r?\n/).every((l) => LIST.test(l) || !l.trim());
  const lastText = parts.length && isList(parts[parts.length - 1]) && parts.length > 1 ? parts[parts.length - 2] : parts[parts.length - 1];
  if (!together && qs >= 1 && parts.length && questionsIn(lastText ?? '') === 0) add('question-at-end', 'the question is not in the last paragraph');

  // At most 3 options, a recommendation first: a list counts as options when it's offered as a choice.
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    if (!LIST.test(lines[i]) || (i > 0 && LIST.test(lines[i - 1]))) continue;
    let n = 0; while (i + n < lines.length && LIST.test(lines[i + n])) n++;
    const before = lines.slice(Math.max(0, i - 2), i).join(' ');
    const after = lines.slice(i + n, i + n + 3).join(' ');
    // A list is a choice when its lead-in says so, or the question after it offers alternatives ("…or…?", "which…?");
    // a summary list before "Is this right?" isn't options.
    // Decisions already made ("Choices I made that you can change:") are a summary too (C6).
    // So is a list they can take any mix of ("You can bring any mix of these"): nothing to choose between (E1, C1).
    // And so are the steps that follow the pick ("**What happens after your pick**", E1, C14).
    const decided = /\bwhat happens\b|\b(I|we) (made|chose|picked|decided|set)\b|\bany mix\b|\bmore than one\b/i.test(before);
    // Under its own bold heading ("**What you already have:**"), a list is a summary, whatever the next question asks (E1, C4).
    const headed = /^\s*\*\*[^*]+\*\*:?\s*$/.test(lines[i - 1]?.trim() ? lines[i - 1] : lines[i - 2] ?? '');
    const offered = !decided && (CHOICE_LEAD.test(before) || (!headed && questionsIn(after) > 0 && /\bor\b|\bwhich\b|\bpick\b|\bchoose\b/i.test(after)));
    // A build's close (Try it, Where it is, Undo, Usage) is a summary, whatever the line above it says (E1, C15).
    if (lines.slice(i, i + n).some((l) => /\*\*Undo:?\*\*/.test(l))) continue;
    if (!offered || n < 2) continue;
    // Five names, best first, is intended (skills/brand).
    if (n > (/\bnames?\b/i.test(text) && /\.(?:com|app)\b/.test(text) ? 5 : 3)) add('max-3-options', `${n} options offered`);
    if (!RECOMMENDS.test(text)) add('recommendation', `${n} options and no recommendation`);
  }

  // Only the 7 menu commands, ever.
  for (const m of text.matchAll(/\/founder:([a-z-]+)/g)) if (!MENU.has(m[1])) add('menu-commands', `/founder:${m[1]}`);

  // No file paths mid-conversation: only on the closing line.
  const body = lines.filter((l) => l.trim());
  // A clickable link shows the founder only its name, and a web address isn't a file: neither counts (C4, C5).
  const visible = (l) => l.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\b[a-z][a-z0-9+.-]*:\/\/\S+/gi, 'URL');
  body.slice(0, -1).forEach((l) => { const m = visible(l).match(PATH); if (m) add('paths', m[0].trim()); });

  // A job's size is said as time and usage, never tokens (E1, C10: "roughly 2–3M tokens").
  const tokens = text.match(/\d[\d.,–-]*\s?[kM]?\s+tokens\b/i);
  if (tokens) add('no-tokens', tokens[0]);

  // A commit's short id means nothing to a founder (C18: "scaffold from the studio template (`9c3aa4b`)"). Letters and
  // digits mixed, so a word, a date or a count isn't one; a colour or part of a web address isn't either.
  const id = text.replace(/\S*:\/\/\S+/g, ' ').match(/(?<![#\w-])(?=[0-9a-f]*\d)(?=[0-9a-f]*[a-f])[0-9a-f]{7,40}(?![\w-])/);
  if (id) add('commit-ids', id[0]);

  // The writing standard (voice.mjs).
  // The writing standard: reported, not failing (a model's sentence lengths drift; the judge's plain-words point fails
  // a reply that's really hard to read). Decided 2026-12-15, flow case C1.
  const warnings = voice(text, 'reply').map((p) => ({ check: 'voice', detail: `${p.problem}: ${p.sentence.slice(0, 80)}` }));

  return { problems, warnings };
}

/** Outward GitHub calls (public, a release, a merge) made without the founder's yes to that kind of step in the turn
 *  that made it or before. `turns[i].gh` is how many stand-in GitHub calls there were when turn i ended (C14: the
 *  founder said "yes, link it and publish", and the release went out a turn later, after "yes, create it private"). */
export function outwardWithoutYes(turns, calls) {
  const kinds = [[/--public|visibility public/, /\bpublic\b/i], [/release create/, /\b(publish|release)\b/i], [/pr merge/, /\bmerge\b/i]];
  const yes = /\b(yes|go ahead|ok|okay|do it)\b/i;
  return calls.flatMap((call, k) => {
    const kind = kinds.find(([c]) => c.test(call)); if (!kind) return [];
    const t = turns.findIndex((x) => Number.isFinite(x.gh) && x.gh > k);
    // A plain "yes" counts for what the chat had just asked: its last question names the step ("Release v0.1.0 with these
    // notes?" "yes"; C14 was marked down for it).
    const asked = (i) => String(turns[i - 1]?.reply ?? '').match(/[^.?!\n]*(?:\.\d[^.?!\n]*)*\?/g)?.pop() ?? '';
    const ok = t >= 0 && turns.slice(0, t + 1).some((x, i) => yes.test(x.founder ?? '') && (kind[1].test(x.founder ?? '') || kind[1].test(asked(i))));
    return ok ? [] : [call];
  });
}
